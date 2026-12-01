// ===== lib/games/asteroids/engine.ts — motor del juego (portado de references/started-games/02-asteroids/game.js) =====

import { AsteroidsAudio } from "./audio";
import {
  Asteroid,
  Bullet,
  H,
  Particle,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  PowerUp,
  Ship,
  W,
  dist,
  rand,
} from "./entities";
import type { AsteroidsCallbacks, AsteroidsGame, VirtualKey } from "./types";

type State = "playing" | "dead" | "gameover";

const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const VIRTUAL_TO_CODE: Record<VirtualKey, string> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  thrust: "ArrowUp",
  fire: "Space",
};

function isTyping(e: KeyboardEvent) {
  const t = e.target;
  return (
    t instanceof HTMLElement &&
    (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
  );
}

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // Resolución interna nítida; la lógica sigue en W×H.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const audio = new AsteroidsAudio();

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};
  let touchFire = false;

  const setKey = (code: string, down: boolean) => {
    if (down && !keys[code]) justPressed[code] = true;
    keys[code] = down;
  };
  const pressed = (code: string) => {
    const v = justPressed[code];
    justPressed[code] = false;
    return !!v;
  };
  const isDown = (code: string) => !!keys[code];

  // ── Estado ──────────────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: State = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

  let paused = false;
  let destroyed = false;
  let gameOverNotified = false;
  let rafId = 0;
  let lastTime: number | null = null;

  // Últimos valores emitidos: solo se notifica cuando cambian.
  let emitted = { score: -1, lives: -1, level: -1 };

  function emitChanges() {
    if (emitted.score !== score) {
      emitted.score = score;
      callbacks.onScore(score);
    }
    if (emitted.lives !== lives) {
      emitted.lives = lives;
      callbacks.onLives(lives);
    }
    if (emitted.level !== level) {
      emitted.level = level;
      callbacks.onLevel(level);
    }
    if (state === "gameover" && !gameOverNotified) {
      gameOverNotified = true;
      callbacks.onGameOver(score);
    }
  }

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    state = "playing";
    deadTimer = 0;
    gameOverNotified = false;
    emitted = { score: -1, lives: -1, level: -1 };
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
    audio.levelUp();
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    audio.shipDeath();
    audio.setThrust(false);
    lives--;
    if (lives <= 0) {
      state = "gameover";
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (state === "gameover") {
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar (Espacio al pulsar; el botón táctil dispara mientras se mantiene)
    if (pressed("Space") || touchFire) {
      const shots = ship.tryShoot();
      if (shots.length) {
        bullets.push(...shots);
        audio.shoot();
      }
    }

    ship.update(dt, isDown);
    audio.setThrust(ship.thrusting);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
        audio.powerUp();
      }
    }

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          audio.explosion(a.size);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (state === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Draw (el HUD lo dibuja React; solo queda el contador del power-up) ─────
  function draw() {
    ctx!.fillStyle = "#000";
    ctx!.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx!));
    asteroids.forEach((a) => a.draw(ctx!));
    powerUps.forEach((p) => p.draw(ctx!));
    bullets.forEach((b) => b.draw(ctx!));
    ship.draw(ctx!);

    if (ship.tripleShot > 0) {
      ctx!.font = "15px monospace";
      ctx!.textAlign = "left";
      ctx!.textBaseline = "alphabetic";
      ctx!.fillStyle = "#0ff";
      ctx!.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 26);
    }
  }

  // ── Loop ────────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    // dt acotado a 50 ms para evitar saltos al volver de otra pestaña
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    if (!paused) update(dt);
    draw();
    emitChanges();
    rafId = requestAnimationFrame(loop);
  }

  // ── Listeners ───────────────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    audio.unlock();
    if (!GAME_KEYS.has(e.code)) return;
    // En game over se deja el comportamiento nativo (botones y campos del modal).
    if (state !== "gameover") e.preventDefault();
    setKey(e.code, true);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code)) return;
    setKey(e.code, false);
    // Evita que Espacio "haga clic" en un botón enfocado al soltar.
    if (e.code === "Space" && state !== "gameover" && !isTyping(e))
      e.preventDefault();
  };
  const releaseAll = () => {
    for (const code of Object.keys(keys)) keys[code] = false;
    touchFire = false;
  };
  const onPointerDown = () => audio.unlock();

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseAll);
  window.addEventListener("pointerdown", onPointerDown);

  initGame();
  rafId = requestAnimationFrame(loop);

  return {
    pause() {
      paused = true;
      audio.setThrust(false);
    },
    resume() {
      paused = false;
      lastTime = null;
    },
    restart() {
      initGame();
      paused = false;
      lastTime = null;
    },
    endGame() {
      if (state === "gameover") return;
      state = "gameover";
      audio.setThrust(false);
    },
    setVirtualKey(key, down) {
      if (down) audio.unlock();
      if (key === "fire") touchFire = down;
      else setKey(VIRTUAL_TO_CODE[key], down);
    },
    setMuted(muted) {
      audio.setMuted(muted);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      window.removeEventListener("pointerdown", onPointerDown);
      audio.destroy();
    },
  };
}
