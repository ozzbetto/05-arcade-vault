"use client";

// ===== components/games/TouchControls.tsx — botones táctiles (solo con puntero grueso, ver .touch-controls) =====

import type { PointerEvent } from "react";
import type { VirtualKey } from "@/lib/games/asteroids/types";

const BUTTONS: { key: VirtualKey; label: string; aria: string }[] = [
  { key: "left", label: "◀", aria: "Rotar a la izquierda" },
  { key: "right", label: "▶", aria: "Rotar a la derecha" },
  { key: "thrust", label: "▲", aria: "Propulsar" },
  { key: "fire", label: "●", aria: "Disparar" },
];

export function TouchControls({
  onKey,
}: {
  onKey: (key: VirtualKey, down: boolean) => void;
}) {
  const down = (key: VirtualKey) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    onKey(key, true);
  };
  const up = (key: VirtualKey) => () => onKey(key, false);

  return (
    <div className="touch-controls" onContextMenu={(e) => e.preventDefault()}>
      <div className="touch-group">
        {BUTTONS.slice(0, 2).map((b) => (
          <button
            key={b.key}
            className="touch-btn"
            aria-label={b.aria}
            onPointerDown={down(b.key)}
            onPointerUp={up(b.key)}
            onPointerCancel={up(b.key)}
            onLostPointerCapture={up(b.key)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div className="touch-group">
        {BUTTONS.slice(2).map((b) => (
          <button
            key={b.key}
            className={"touch-btn" + (b.key === "fire" ? " fire" : "")}
            aria-label={b.aria}
            onPointerDown={down(b.key)}
            onPointerUp={up(b.key)}
            onPointerCancel={up(b.key)}
            onLostPointerCapture={up(b.key)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}
