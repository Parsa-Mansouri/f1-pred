import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

/**
 * The signature of the site: cobalt and marigold meeting on a slant, full width.
 * The seam leans toward whoever is behind, so the leader holds more of the screen.
 */
export function Seam({ left, right, scores, className }: {
  left: ReactNode;
  right: ReactNode;
  /** Moves the seam. Leave out for an even split. */
  scores?: [number, number];
  className?: string;
}) {
  const [a, b] = scores ?? [0, 0];
  // Never more than 7 points of the width, so the smaller side still fits its score.
  const at = a + b === 0 ? 50 : 50 + Math.max(-7, Math.min(7, ((a - b) / (a + b)) * 40));
  return (
    <div className={cx("relative isolate overflow-hidden bg-marigold [--slant:0.75rem] lg:[--slant:2.5rem]", className)} style={{ "--at": `${at}%` } as CSSProperties}>
      <div aria-hidden className="seam absolute inset-0 -z-10 bg-cobalt" />
      <div className="grid grid-cols-[calc(var(--at)-var(--slant))_minmax(0,1fr)] gap-x-[calc(var(--slant)*2)]">
        <div className="min-w-0 text-right text-white">{left}</div>
        <div className="min-w-0 text-ink">{right}</div>
      </div>
    </div>
  );
}
