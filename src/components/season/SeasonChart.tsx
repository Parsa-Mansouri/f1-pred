"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cx } from "@/components/ui/cx";
import { axisTicks, leadText, type GapPoint } from "./stats";

const short = (name: string) => name.replace(/ Grand Prix$/, "");

/** Both running totals across the season. The space between the lines is the gap, in the leader's colour. */
export function SeasonChart({ title, detail, points, leftName, rightName }: {
  title: string;
  detail: string;
  /** At least one. */
  points: GapPoint[];
  leftName: string;
  rightName: string;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const last = points.length - 1;
  const at = chosen === null ? last : Math.min(chosen, last);
  const now = points[at], before = points[at - 1], end = points[last];

  const ticks = axisTicks(Math.max(end.left, end.right));
  const top = ticks[ticks.length - 1];
  // The year grows from the left edge: nobody has points before round one.
  const x = (i: number) => ((i + 1) / points.length) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const all = [{ left: 0, right: 0 }, ...points];
  const line = (side: "left" | "right") => all.map((p, i) => `${i ? "L" : "M"}${x(i - 1)} ${y(p[side])}`).join("");

  const gaps = points.flatMap((p, i) => {
    const from = all[i], x0 = x(i - 1), x1 = x(i), d0 = from.left - from.right, d1 = p.left - p.right;
    const piece = (ahead: boolean, corners: [number, number][]) => ({ ahead, d: `M${corners.map((c) => c.join(" ")).join("L")}Z` });
    const start: [number, number][] = [[x0, y(from.left)], [x0, y(from.right)]], stop: [number, number][] = [[x1, y(p.right)], [x1, y(p.left)]];
    if (d0 * d1 >= 0) return [piece(d0 + d1 > 0, [...start, ...stop])];
    // The lead changed hands on the way here, so the colour changes where the lines cross.
    const t = d0 / (d0 - d1), cross: [number, number] = [x0 + (x1 - x0) * t, y(from.left + (p.left - from.left) * t)];
    return [piece(d0 > 0, [...start, cross]), piece(d1 > 0, [cross, ...stop])];
  });

  // The two names at the end of the lines keep clear of each other.
  const middle = (y(end.left) + y(end.right)) / 2, apart = Math.max(5, Math.abs(y(end.left) - y(end.right)) / 2);
  const names = [
    { name: leftName, tone: "text-parsa", y: middle + (end.left >= end.right ? -apart : apart) },
    { name: rightName, tone: "text-amir", y: middle + (end.left >= end.right ? apart : -apart) },
  ];
  const players = [
    { name: leftName, dot: "bg-parsa", total: now.left, won: now.left - (before?.left ?? 0) },
    { name: rightName, dot: "bg-amir", total: now.right, won: now.right - (before?.right ?? 0) },
  ];

  const clamp = (i: number) => Math.max(0, Math.min(last, i));
  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setChosen(clamp(Math.round(((event.clientX - box.left) / box.width) * points.length) - 1));
  }
  function onKeyDown(event: KeyboardEvent) {
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setChosen(clamp(to));
  }

  return (
    <>
      {/* The gap and both totals stand beside the title. */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <header>
          <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">{title}</h1>
          <p className="mt-1.5 text-chalk-soft lg:mt-3 lg:text-lg">{detail}</p>
        </header>
        {/* Fixed widths, so moving along the graph shifts nothing. */}
        <div className="flex flex-col-reverse gap-3 lg:flex-row lg:items-end lg:gap-[4vw]">
          <div className="min-w-0 lg:w-[20rem] lg:pb-2 lg:text-right">
            <p className="font-medium text-balance lg:text-2xl">{leadText(now.gap, leftName, rightName)}</p>
            <p className="mt-0.5 truncate text-sm text-chalk-soft lg:text-base">after {short(now.name)}{now.provisional && ", provisional"}</p>
          </div>
          <dl className="flex shrink-0 gap-8 lg:gap-[3vw]">
            {players.map((p) => (
              <div key={p.name} className="w-20 lg:w-[max(7.5rem,9vw)]">
                <dt className="flex items-center gap-2 text-sm text-chalk-soft lg:text-base">
                  <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", p.dot)} />
                  <span className="truncate">{p.name}</span>
                </dt>
                <dd className="tabular mt-1">
                  <span className="big block text-[2.5rem] lg:text-[clamp(3.5rem,5vw,8rem)]">{p.total}</span>
                  <span className="block text-sm text-chalk-soft lg:text-base">+{p.won}<span className="sr-only"> that weekend</span></span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="mt-6 flex flex-col pr-13 pl-9 lg:mt-[4svh] lg:min-h-0 lg:flex-1 lg:pr-26 lg:pl-12">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Points after each weekend"
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={at + 1}
          aria-valuetext={`${now.name}: ${leftName} ${now.left}, ${rightName} ${now.right}`}
          onKeyDown={onKeyDown}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setChosen(null)}
          className="relative h-[42svh] min-h-60 cursor-crosshair touch-pan-y rounded-sm outline-offset-8 select-none lg:h-auto lg:min-h-0 lg:flex-1"
        >
          {/* Paint on the road: a broken line for each step, a solid edge at nought and the start line. */}
          {ticks.map((tick) => (
            <div key={tick} aria-hidden className={cx("absolute inset-x-0", tick ? "h-0.5 bg-[repeating-linear-gradient(90deg,var(--color-chalk)_0_1.5rem,transparent_1.5rem_3rem)] opacity-25" : "h-1 bg-chalk/80")} style={{ top: `${y(tick)}%` }} />
          ))}
          {ticks.map((tick) => (
            <span key={tick} aria-hidden className="tabular absolute right-full mr-3 -translate-y-1/2 text-sm text-chalk-soft" style={{ top: `${y(tick)}%` }}>{tick}</span>
          ))}
          <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-chalk/80" />
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible [&_path]:[vector-effect:non-scaling-stroke]">
            <g className="chart-gap">
              {gaps.map(({ ahead, d }) => <path key={d} d={d} fill={ahead ? "var(--color-parsa)" : "var(--color-amir)"} fillOpacity="0.22" />)}
            </g>
            <g fill="none" strokeLinejoin="round" strokeLinecap="round" className="chart-lines [stroke-width:5px] lg:[stroke-width:max(7px,0.55vw)]">
              <path d={line("right")} stroke="var(--color-amir)" />
              <path d={line("left")} stroke="var(--color-parsa)" />
            </g>
            <path d={`M${x(at)} 0V100`} stroke="var(--color-chalk)" strokeOpacity="0.45" />
            {/* A line of no length with round ends is a circle that the stretched picture can't squash. */}
            {(["right", "left"] as const).map((side) => (
              <g key={side} fill="none" strokeLinecap="round">
                <path d={`M${x(at)} ${y(now[side])}h0`} stroke="var(--color-chalk)" strokeWidth="22" />
                <path d={`M${x(at)} ${y(now[side])}h0`} stroke={side === "left" ? "var(--color-parsa)" : "var(--color-amir)"} strokeWidth="14" />
              </g>
            ))}
          </svg>
          {names.map((n) => (
            <span key={n.name} aria-hidden className={cx("absolute left-full ml-3.5 max-w-10 -translate-y-1/2 truncate text-sm font-medium lg:ml-5 lg:max-w-21 lg:text-lg", n.tone)} style={{ top: `${n.y}%` }}>
              {n.name}
            </span>
          ))}
        </div>
        <ol aria-hidden className="relative mt-3 h-5 shrink-0 text-sm">
          {points.map((p, i) => (
            <li
              key={p.round}
              className={cx("absolute -translate-x-1/2 whitespace-nowrap", i === at ? "text-chalk" : "text-chalk-soft", points.length > 12 && (last - i) % 2 === 1 && "max-lg:hidden")}
              style={{ left: `${x(i)}%` }}
            >
              <span className={points.length <= 12 ? "lg:hidden" : undefined}>{p.round}</span>
              {points.length <= 12 && <span className="max-lg:hidden">{short(p.name)}</span>}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
