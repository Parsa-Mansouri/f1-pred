"use client";

import { useEffect, useRef } from "react";
import { cx } from "@/components/ui/cx";
import { RULES } from "@/lib/scoring/rules";

const { minPosition, maxPosition } = RULES.pwhat;
const FACES = Array.from({ length: maxPosition - minPosition + 1 }, (_, i) => minPosition + i);
/** One face per row, plus enough of the start again to land on any of them after a full run. */
const STRIP = [...FACES, ...FACES];

export interface DrumProps {
  /** Null until the server says which position was rolled. */
  position: number | null;
  /** How long the drum still has to run once the position is known. */
  landMs: number;
  animate: boolean;
  /** Sets how big the paint is. */
  className?: string;
}

/** The number drum. Decorative: the position is announced separately. */
export function Drum({ position, landMs, animate, className }: DrumProps) {
  const strip = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = strip.current;
    if (!node || !animate) return;
    const row = 100 / STRIP.length;
    const to = (index: number) => `translateY(${-index * row}%)`;
    if (position === null) {
      const loop = node.animate([{ transform: to(0) }, { transform: to(FACES.length) }], {
        duration: 900,
        iterations: Infinity,
      });
      return () => loop.cancel();
    }
    if (landMs <= 0) return;
    const at = FACES.length + position - minPosition;
    const landing = node.animate([{ transform: to(at - 12) }, { transform: to(at) }], {
      duration: landMs,
      easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
    });
    return () => landing.cancel();
  }, [position, landMs, animate]);

  const resting = position === null ? 0 : position - minPosition;
  return (
    <span aria-hidden className={cx("big tabular flex h-[1em] items-start overflow-hidden leading-none font-[800] [font-stretch:80%]", className)}>
      {/* The P travels with its number, so one digit or two both sit in the middle of the box. */}
      {animate ? (
        <span ref={strip} className="block w-[1.8em] text-center" style={{ transform: `translateY(${(-resting * 100) / STRIP.length}%)` }}>
          {STRIP.map((face, i) => (
            <span key={i} className="block h-[1em] leading-none">
              P{face}
            </span>
          ))}
        </span>
      ) : (
        <span className="block w-[1.8em] text-center leading-none">P{position}</span>
      )}
    </span>
  );
}
