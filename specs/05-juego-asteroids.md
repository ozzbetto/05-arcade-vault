# 05 — Primer juego jugable: Asteroids

**Estado:** Implementado
**Depende de:** SPEC 01
**Fecha:** 2026-11-29

**Objetivo:** Reemplazar la simulación de puntaje de `/juegos/asteroids/jugar` por el juego Asteroids real (`references/started-games/02-asteroids/`), portado a TypeScript, con sonido, controles táctiles e integrado al HUD, la pausa y el guardado de puntaje de la plataforma; y hacer que `/salon` muestre la mejor marca real del jugador.

## Alcance

**Incluye:**

- **Motor TypeScript** en `lib/games/asteroids/`, portado de `game.js` sin globales ni acceso propio al DOM: `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle` y la lógica de estado. Se conserva la mecánica original: 3 vidas, invencibilidad de 3 s al reaparecer, asteroides que se dividen 3→2→1, power-up de triple disparo (5 s), niveles progresivos (`3 + nivel` asteroides), partículas y envolvimiento toroidal del espacio.
- **Componente cliente** `components/games/AsteroidsCanvas.tsx`: monta el canvas, crea el motor en `useEffect` y lo destruye al desmontar (cancela `requestAnimationFrame`, quita listeners, cierra el audio).
- **Integración en `GamePlayer.tsx`:** si `game.id === "asteroids"` se renderiza `AsteroidsCanvas` dentro de `.crt-screen` en vez de `.game-arena`. Los demás juegos conservan la simulación actual.
- **HUD de la plataforma:** puntaje, vidas y nivel salen del motor vía callbacks. Se elimina el HUD dibujado en canvas (`drawHUD`) y solo se conserva dentro del canvas el contador del power-up `3x`.
- **Pausa y fin:** PAUSA/REANUDAR, tecla `P`, FIN, SALIR y el modal de fin de juego (guardar puntaje, jugar de nuevo) funcionan con el motor. La partida se pausa sola si la pestaña pierde visibilidad.
- **Estilo visual original:** vectorial blanco sobre negro dentro del marco CRT. Canvas lógico 800×600, escalado por CSS al ancho disponible (4:3) y con `devicePixelRatio` para que no se vea borroso.
- **Controles de teclado:** `←` `→` rotar, `↑` propulsar, `Espacio` disparar, `P` pausa. `preventDefault` sobre flechas y espacio mientras el juego está montado.
- **Controles táctiles:** botones en pantalla (rotar izq., rotar der., propulsar, disparar) visibles solo en dispositivos de puntero grueso (`@media (pointer: coarse)`), con soporte multitáctil (p. ej. propulsar + disparar a la vez) mediante pointer events.
- **Sonido** generado con Web Audio (sin archivos de audio): disparo, explosión de asteroide (más grave cuanto más grande), muerte de la nave, recogida de power-up, propulsor continuo y fanfarria corta de nivel. El `AudioContext` se crea/reanuda con el primer gesto del usuario. Botón MUTE/SONIDO en las acciones del HUD, preferencia en `localStorage` (`av_muted`).
- **Récord real en `/salon`:** la fila "TU MEJOR MARCA" lee `av_scores` y deja de usar el valor inventado (ver Modelo de datos).
- **Renombrar ROCAS → ASTEROIDS** en `lib/data.ts` (`id: "asteroids"`, `title: "ASTEROIDS"`, `cover: "cover-asteroids"`) y en `app/globals.css` (clases `.cover-rocas` → `.cover-asteroids`); corregir además su `long`, que menciona OVNIs inexistentes. La categoría (SHOOTER) no cambia. Actualizar `CLAUDE.md`.

**No incluye:**

- Persistencia en Supabase, auth real ni leaderboard global real (los rankings del resto del salón siguen siendo `seededScores`).
- Portar Tetris ni Arkanoid.
- Música de fondo.
- Menú de configuración de controles ni gamepad.
- Tests automatizados (no hay test runner).

## Modelo de datos

**Motor** (`lib/games/asteroids/types.ts`):

```ts
export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};

export type VirtualKey = "left" | "right" | "thrust" | "fire";

export type AsteroidsGame = {
  pause(): void;
  resume(): void;
  restart(): void;
  endGame(): void; // termina con el puntaje actual
  setVirtualKey(key: VirtualKey, down: boolean): void; // controles táctiles
  setMuted(muted: boolean): void;
  destroy(): void;
};

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame;
```

El motor mantiene `W = 800`, `H = 600`, `dt` acotado a 50 ms y la entrada por `keys` / `justPressed`; `setVirtualKey` escribe en el mismo mapa que el teclado.

**Récord en `/salon`** (sin cambios de esquema; `av_scores` ya guarda `{ game, score, name, at }`):

- Mejor marca = máximo `score` de las entradas con `game === tab` y `name === user.name`.
- Rango = `1 + cantidad de filas del ranking mock con score mayor`; si queda fuera del top 12 se muestra `—`.
- Fecha = la de `at` formateada `dd/mm/aaaa`.
- Sin entradas del jugador para ese juego: la fila muestra `SIN MARCA AÚN`.
- Aplica a todos los juegos (la simulación actual de los demás también guarda en `av_scores`).
- Nuevo helper `readBestScore(game, name)` en `lib/auth-context.tsx` (lectura segura de `localStorage`).

**Preferencia de sonido:** `localStorage["av_muted"]` = `"1"` | ausente.

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/` lo relevante a Client Components y efectos antes de escribir código.
2. Crear rama `spec-05-juego-asteroids` (la crea `/spec-impl`).
3. `lib/games/asteroids/`: `types.ts`, `entities.ts` (clases con `draw(ctx)`), `audio.ts` (sintetizador Web Audio), `engine.ts` (`createAsteroidsGame`). Quitar de la lógica: HUD en canvas, reinicio con `Espacio` en game over y el `initGame()` automático al cargar.
4. `components/games/AsteroidsCanvas.tsx` con `forwardRef`/callback que entrega el handle `AsteroidsGame` al padre.
5. `components/games/TouchControls.tsx`: cuatro botones con `onPointerDown/Up/Cancel/Leave` → `setVirtualKey`.
6. `GamePlayer.tsx`: rama para `asteroids`; `lives` pasa a estado real; `endGame`/`restart` delegan en el motor; botón de sonido; pausa por `visibilitychange`.
7. `app/globals.css`: canvas dentro de `.crt-screen` (`width: 100%`, `aspect-ratio: 4/3`, fondo negro), estilos de `TouchControls` y botón de sonido.
8. `lib/auth-context.tsx` + `app/salon/page.tsx`: `readBestScore` y fila "TU MEJOR MARCA" real.
9. `lib/data.ts` y `app/globals.css`: renombrar ROCAS a ASTEROIDS (id, título, clase de portada) y corregir `long`. `CLAUDE.md`: estructura, limitaciones (quitar la de "nadie lee `av_scores`" y la de vidas fijas para ASTEROIDS) y listado de specs.
10. `npm run lint` y `npm run build`; verificación manual en navegador (escritorio y emulación táctil).

## Criterios de aceptación

- [x] `/juegos/asteroids/jugar` muestra Asteroids jugable en la pantalla CRT; los otros juegos no cambian.
- [x] `←` `→` `↑` `Espacio` rotan, propulsan y disparan; la página no hace scroll con esas teclas.
- [x] El HUD de la plataforma refleja puntaje, vidas y nivel en tiempo real; el canvas no dibuja un HUD duplicado.
- [x] PAUSA/REANUDAR y `P` congelan y continúan la partida sin saltos; cambiar de pestaña la pausa.
- [x] Al perder la última vida aparece el modal con la puntuación final; GUARDAR llama a `saveScore` con `game: "asteroids"`; JUGAR DE NUEVO reinicia desde cero (3 vidas, nivel 1, puntaje 0).
- [x] FIN termina la partida con el puntaje actual.
- [ ] Al salir de la pantalla no quedan loops, listeners ni audio activos; volver a entrar no duplica disparos.
- [ ] En dispositivo táctil aparecen los 4 botones y se pueden pulsar dos a la vez; en escritorio no aparecen.
- [ ] Hay sonido en disparo, explosión, muerte, power-up, propulsor y nivel; MUTE lo silencia y la preferencia persiste tras recargar; no suena nada antes del primer gesto del usuario.
- [x] El canvas se ve nítido y mantiene 4:3 en escritorio y en ventanas estrechas.
- [x] `/salon` muestra la mejor marca real del jugador logueado por juego, o `SIN MARCA AÚN`; ya no aparece el valor inventado.
- [x] `npm run lint` y `npm run build` sin errores.
- [x] `CLAUDE.md` refleja los archivos nuevos y el estado del spec.

## Decisiones tomadas y descartadas

- **Motor TS puro + componente React delgado** frente a incrustar `index.html` en un `<iframe>`: el iframe no permite HUD, pausa, sonido ni puntaje compartidos con la plataforma.
- **HUD en React, no en canvas** (decisión del usuario): evita duplicar información; solo el contador `3x` queda dentro del canvas porque es del juego.
- **Estilo original blanco vectorial** (decisión del usuario) frente a recolorear con la paleta neón: el marco CRT ya aporta la identidad visual.
- **Sonido sintetizado con Web Audio** frente a archivos mp3: cero assets, cero licencias y tamaño nulo. Costo: sonidos más simples.
- **Controles táctiles por `pointer: coarse`** frente a detectar por ancho de pantalla: un portátil estrecho no debe mostrar botones táctiles.
- **El récord se busca por `name === user.name`**: `av_scores` no guarda un id de usuario. Si el jugador edita sus iniciales en el modal, esa marca no cuenta como suya. Se acepta hasta que haya auth real.
- **Game over y reinicio en el modal de la plataforma**, no en el overlay del canvas.

## Riesgos identificados

- **Autoplay de audio:** los navegadores bloquean `AudioContext` sin gesto; se crea/reanuda en el primer `keydown` o toque.
- **React StrictMode** monta/desmonta los efectos dos veces en desarrollo: `destroy()` debe ser idempotente y no dejar listeners huérfanos.
- **Re-renders por callbacks a 60 fps:** `onScore`/`onLives`/`onLevel` solo se emiten cuando el valor cambia.
- **`useEffect` y lint de React 19:** evitar `setState` síncrono dentro del efecto; los callbacks lo hacen de forma asíncrona respecto del render.
- **Convención de Next 16** puede diferir de versiones anteriores; consultar `node_modules/next/dist/docs/` antes de codificar.

## Qué **no** entra en este spec

- Persistencia o leaderboard en Supabase, auth real.
- Otros juegos portados, música de fondo, gamepad o remapeo de teclas.
- Tests automatizados.

Cada uno de ellos, si se aborda, va en su propio spec.
