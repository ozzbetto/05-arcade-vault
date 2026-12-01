// ===== lib/games/asteroids/types.ts — contrato público del motor (spec 05) =====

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
  /** Termina la partida con el puntaje actual. */
  endGame(): void;
  /** Entrada de los controles táctiles (misma ruta que el teclado). */
  setVirtualKey(key: VirtualKey, down: boolean): void;
  setMuted(muted: boolean): void;
  /** Idempotente: cancela el loop, quita listeners y cierra el audio. */
  destroy(): void;
};
