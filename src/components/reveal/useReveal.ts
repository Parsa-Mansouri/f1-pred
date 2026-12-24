"use client";

import { useLayoutEffect, useState } from "react";
import { useStored } from "@/components/pick/stored";

/**
 * Counts up to `steps`, one at a time. Plays once per player on this phone unless `replay`,
 * and is only marked as seen when it finishes, so leaving halfway is safe.
 * Nothing runs until `ready`: a waiting board must not count as having been seen.
 */
export function useReveal(seenKey: string, steps: number, replay: boolean, ready: boolean) {
  const [seen, setSeen] = useStored(seenKey);
  const [mode, setMode] = useState<"play" | "still" | null>(null);
  const [step, setStep] = useState(0);
  if (ready && mode === null && seen !== undefined) setMode(replay || seen === null ? "play" : "still");

  const shown = mode === "still" ? steps : step;
  const done = shown >= steps;

  // Next keeps a page alive after you leave it, so start over when it comes back.
  useLayoutEffect(
    () => () => {
      setMode(null);
      setStep(0);
    },
    [],
  );

  useLayoutEffect(() => {
    if (mode !== "play") return;
    if (step >= steps) {
      setSeen("1");
      return;
    }
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "visible") {
        timer = window.setTimeout(() => setStep((n) => n + 1), step === 0 ? 450 : 700);
      }
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [mode, step, steps, setSeen]);

  return { shown, done, still: mode === "still", showAll: () => setStep(steps) };
}
