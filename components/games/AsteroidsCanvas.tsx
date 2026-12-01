"use client";

// ===== components/games/AsteroidsCanvas.tsx — monta el motor de Asteroids en un canvas (spec 05) =====

import { useEffect, useRef, type RefObject } from "react";
import { createAsteroidsGame } from "@/lib/games/asteroids/engine";
import type {
  AsteroidsCallbacks,
  AsteroidsGame,
} from "@/lib/games/asteroids/types";

type Props = AsteroidsCallbacks & {
  /** El padre recibe aquí el handle del motor (pausa, reinicio, teclas virtuales). */
  gameRef: RefObject<AsteroidsGame | null>;
  muted: boolean;
};

export function AsteroidsCanvas({ gameRef, muted, ...callbacks }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacksRef = useRef<AsteroidsCallbacks>(callbacks);
  const mutedRef = useRef(muted);

  useEffect(() => {
    callbacksRef.current = callbacks;
    mutedRef.current = muted;
    gameRef.current?.setMuted(muted);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Callbacks estables: siempre delegan en la última versión de las props.
    const game = createAsteroidsGame(canvas, {
      onScore: (s) => callbacksRef.current.onScore(s),
      onLives: (l) => callbacksRef.current.onLives(l),
      onLevel: (l) => callbacksRef.current.onLevel(l),
      onGameOver: (s) => callbacksRef.current.onGameOver(s),
    });
    game.setMuted(mutedRef.current);
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, [gameRef]);

  return (
    <canvas
      ref={canvasRef}
      className="asteroids-canvas"
      aria-label="Juego Asteroids"
    />
  );
}
