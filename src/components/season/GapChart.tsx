"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { chartScale, leadText, type GapPoint } from "./stats";

const HEIGHT = 168;
const MID = HEIGHT / 2;
const REACH = MID - 4;

export interface GapChartProps {
  points: GapPoint[];
  /** Weekends in the season, so bars fill the board from the left as it goes on. */
  slots: number;
  leftName: string;
  rightName: string;
}

/**
 * The gap after each weekend. Up is the left player and down is the right one, so
 * position carries the answer even without colour.
 */
export function GapChart({ points, slots, leftName, rightName }: GapChartProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  const last = points.length - 1;
  const at = chosen === null ? last : Math.min(chosen, last);
  const current = points[at];
  const count = Math.max(slots, points.length);
  const scale = chartScale(points);
  const slot = 100 / count;
  const spoken = `Round ${current.round}, ${current.name}: ${leadText(current.gap, leftName, rightName)}`;

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * count);
    setChosen(Math.max(0, Math.min(last, index)));
  }

  function onKeyDown(event: KeyboardEvent) {
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setChosen(Math.max(0, Math.min(last, to)));
  }

  return (
    <div>
      {/* Fixed height, so choosing a weekend moves nothing. */}
      <div className="h-12">
        {/* A long name is cut, never the number. */}
        <p className="flex gap-1 font-bold tabular">
          {current.gap === 0 ? (
            "Level"
          ) : (
            <>
              <span className="truncate">{current.gap > 0 ? leftName : rightName}</span>
              <span className="shrink-0">ahead by {Math.abs(current.gap)}</span>
            </>
          )}
        </p>
        <p className="truncate text-sm text-ink-soft">
          After round {current.round}, {current.name}
          {current.provisional && " (provisional)"}
        </p>
      </div>

      <p className="flex items-center justify-between gap-2 py-1 text-sm">
        <span className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="size-3 shrink-0 bg-cobalt" />
          <span className="truncate">{leftName}</span>
          <span className="shrink-0">ahead, up</span>
        </span>
        <span className="shrink-0 text-ink-soft tabular">{scale}</span>
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Gap after each weekend"
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={at + 1}
        aria-valuetext={spoken}
        onKeyDown={onKeyDown}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={(event) => event.pointerType === "mouse" && setChosen(null)}
        className="rounded-plate cursor-crosshair touch-pan-y select-none bg-white"
      >
        <svg aria-hidden width="100%" height={HEIGHT} className="block">
          <rect x={`${at * slot}%`} y={0} width={`${slot}%`} height={HEIGHT} className="fill-slot" />
          <line x1="0" x2="100%" y1={4} y2={4} className="stroke-slot" />
          <line x1="0" x2="100%" y1={HEIGHT - 4} y2={HEIGHT - 4} className="stroke-slot" />
          <line x1="0" x2="100%" y1={MID} y2={MID} className="stroke-ink" />
          {points.map((p, i) => {
            const size = p.gap === 0 ? 0 : Math.max(3, (Math.abs(p.gap) / scale) * REACH);
            const x = `${i * slot + slot * 0.12}%`;
            const width = `${slot * 0.76}%`;
            if (size === 0) return <rect key={p.round} x={x} width={width} y={MID - 2} height={4} className="fill-ink" />;
            return (
              <rect
                key={p.round}
                x={x}
                width={width}
                y={p.gap > 0 ? MID - size : MID}
                height={size}
                rx={2}
                // Marigold is too pale on white by itself, so it gets an ink edge.
                className={p.gap > 0 ? "fill-cobalt" : "fill-marigold stroke-ink"}
                strokeDasharray={p.provisional ? "3 2" : undefined}
              />
            );
          })}
        </svg>
      </div>
      <p className="flex items-center justify-between gap-2 py-1 text-sm">
        <span className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="size-3 shrink-0 bg-marigold shadow-[inset_0_0_0_1px_var(--color-ink)]" />
          <span className="truncate">{rightName}</span>
          <span className="shrink-0">ahead, down</span>
        </span>
        <span className="shrink-0 text-ink-soft tabular">{scale}</span>
      </p>

      <button
        type="button"
        aria-expanded={table}
        aria-controls="gap-table"
        onClick={() => setTable(!table)}
        className="rounded-plate min-h-11 font-semibold underline underline-offset-4 active:bg-slot"
      >
        {table ? "Hide the table" : "Show as a table"}
      </button>
      {/* Always in the page for screen readers; the button only shows it to everyone. */}
      <div id="gap-table" className={table ? undefined : "sr-only"}>
        <table className="w-full table-fixed text-sm tabular">
          <caption className="sr-only">Points and leader after each finished weekend</caption>
          <thead>
            <tr className="border-b border-edge text-left align-bottom">
              <th scope="col" className="w-12 py-1 font-semibold">Round</th>
              <th scope="col" className="truncate py-1 text-right font-semibold">{leftName}</th>
              <th scope="col" className="truncate py-1 text-right font-semibold">{rightName}</th>
              <th scope="col" className="w-2/5 py-1 pl-3 font-semibold">Leader</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.round} className="border-b border-slot align-top">
                <th scope="row" className="py-1 text-left font-normal">
                  {p.round}
                  <span className="sr-only">, {p.name}</span>
                </th>
                <td className="py-1 text-right">{p.left}</td>
                <td className="py-1 text-right">{p.right}</td>
                <td className="py-1 pl-3 wrap-break-word">
                  {leadText(p.gap, leftName, rightName)}
                  {p.provisional && " (provisional)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
