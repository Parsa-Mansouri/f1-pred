"use client";

import { useCallback, useSyncExternalStore } from "react";

// localStorage can be blocked or full, so the last value is also kept in memory.
const memory = new Map<string, string | null>();
const listeners = new Set<() => void>();

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key: string, value: string | null) {
  memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {}
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  // Another tab wrote it, so memory is stale.
  const external = (event: StorageEvent) => {
    if (event.key) memory.delete(event.key);
    notify();
  };
  listeners.add(notify);
  window.addEventListener("storage", external);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", external);
  };
}

let justLocked = false;
/** Tells the board that replaces the picker to take focus. */
export const markLocked = () => {
  justLocked = true;
};
export const takeJustLocked = () => {
  const was = justLocked;
  justLocked = false;
  return was;
};

/** A string kept on this device. `undefined` until the browser has been asked. */
export function useStored(key: string) {
  const value = useSyncExternalStore(subscribe, () => read(key), () => undefined);
  const set = useCallback((next: string | null) => store(key, next), [key]);
  return [value, set] as const;
}

export function parseStored(value: string | null | undefined): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

