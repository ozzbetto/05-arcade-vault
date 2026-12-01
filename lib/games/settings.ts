// ===== lib/games/settings.ts — preferencia de sonido persistida en localStorage (av_muted) =====

import { useSyncExternalStore } from "react";

const KEY = "av_muted";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

const getServerSnapshot = () => false;

export function setMuted(muted: boolean) {
  try {
    if (muted) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // localStorage no disponible: la preferencia solo vive en esta sesión
  }
  listeners.forEach((l) => l());
}

export function useMuted(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
