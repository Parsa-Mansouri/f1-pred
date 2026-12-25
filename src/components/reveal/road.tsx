import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Slot } from "@/lib/types";
import { BAR, Who, type Outcome } from "./shared";

/** One car from above, nose up, filling whatever box it is given. An unknown team shows its colour. */
export function Car({ src, colour, className }: { src?: string | null; colour?: string; className?: string }) {
  return (
    <span aria-hidden className={cx("relative block", className)}>
      {src ? (
        <Image src={src} alt="" width={320} height={813} unoptimized loading="eager" draggable={false} className="absolute inset-0 size-full object-contain" />
      ) : (
        <span className="absolute inset-x-[30%] inset-y-[12%] rounded-full" style={{ background: colour ?? "var(--color-rule)" }} />
      )}
    </span>
  );
}

/**
 * The painted front of a grid box: the line across and its two short sides. Its parent is `relative`.
 * The caller says how wide, deep and heavy, because `cx` cannot override a class.
 */
export function GridBox({ className }: { className: string }) {
  return <span aria-hidden className={cx("pointer-events-none absolute top-0 border-b-0", className)} />;
}

/** What one answer was worth, always as a word as well as a number. `onPaint` sits on a solid white box. */
export function Points({ outcome, points, onPaint }: { outcome?: Outcome; points?: number; onPaint?: boolean }) {
  if (!outcome) return null;
  if (outcome === "miss") return <span className={onPaint ? undefined : "text-chalk-soft"}>Missed</span>;
  return (
    <span
      className={cx(
        "tabular inline-flex max-w-full items-center rounded-full px-2 font-medium whitespace-nowrap",
        outcome === "hit" ? (onPaint ? "bg-night text-chalk" : "bg-chalk text-night") : "shadow-[inset_0_0_0_2px_currentColor]",
      )}
    >
      {outcome === "hit" ? "Exact" : "Close"} +{points}
    </span>
  );
}

export interface ScoreSide {
  name: string;
  slot: Slot;
  /** Null shows `note` in its place. */
  total: number | null;
  note?: ReactNode;
}

/** Player 1 at the left edge, player 2 at the right, what it all comes to between them. */
export function Scores({ sides, children }: { sides: readonly [ScoreSide, ScoreSide]; children: ReactNode }) {
  return (
    <div className="gutter grid shrink-0 grid-cols-2 items-end gap-x-4 gap-y-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
      <div className="col-span-2 row-start-1 min-w-0 text-center lg:col-span-1 lg:col-start-2 lg:self-center">{children}</div>
      {sides.map((side) => {
        const right = side.slot === 2;
        return (
          <div key={side.slot} className={cx("flex min-w-0 flex-col max-lg:row-start-2 lg:row-start-1", right ? "col-start-2 items-end text-right lg:col-start-3" : "col-start-1 items-start")}>
            <h2 className="max-w-full font-medium lg:text-2xl">
              <Who slot={side.slot} name={side.name} />
            </h2>
            <span aria-hidden className={cx("mt-1 h-1 w-12 rounded-full lg:w-24", BAR[side.slot])} />
            <div className="flex min-h-12 items-baseline gap-1.5 lg:min-h-[clamp(3.5rem,9svh,8rem)]">
              {side.total !== null ? (
                <p className="flex items-baseline gap-1.5">
                  <span className="big tabular text-5xl leading-none lg:text-[clamp(3.5rem,9svh,8rem)]">{side.total}</span>
                  <span className="text-sm text-chalk-soft lg:text-lg">{side.total === 1 ? "point" : "points"}</span>
                </p>
              ) : (
                <p className="flex items-center gap-1.5 self-center text-sm text-chalk-soft lg:text-lg">{side.note}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
