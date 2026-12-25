"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { Scene } from "@/components/scene/Scene";
import type { Paint } from "@/components/scene/car";
import type { Inset, View } from "@/components/scene/world";
import { cx } from "@/components/ui/cx";
import { Panel } from "./hud";

/** What a view shows: its title, the two lower corners, and one line for the phone menu. */
export interface Pieces { title: string; detail: string; left: ReactNode; right: ReactNode; note: string }

type Tab = View | "season";

export interface MenuData {
  track: { path: string; box: string; points: [number, number][] };
  picks: Pieces;
  /** A page of its own, without the 3D scene. */
  season: { note: string; page: ReactNode };
  last: Pieces | null;
  foot: ReactNode;
  number: number;
}

const PAINTS: { name: string; paint: Omit<Paint, "number"> }[] = [
  { name: "Green", paint: { main: "#0b6b4f", second: "#f2f4f5" } },
  { name: "Orange", paint: { main: "#e2622b", second: "#141a21" } },
  { name: "White", paint: { main: "#eef1f3", second: "#0b6b4f" } },
  { name: "Night blue", paint: { main: "#14284f", second: "#f0b429" } },
  { name: "Red", paint: { main: "#b5121f", second: "#f2f4f5" } },
];

function Circuit({ track, dot, className }: { track: MenuData["track"]; dot: Ref<SVGCircleElement>; className: string }) {
  return (
    <svg aria-hidden viewBox={track.box} className={cx("overflow-visible", className)}>
      <path d={track.path} fill="none" stroke="currentColor" strokeWidth="20" strokeLinejoin="round" />
      <circle ref={dot} cx={track.points[0][0]} cy={track.points[0][1]} r="40" fill="var(--color-amir)" />
    </svg>
  );
}

export function PitMenu({ track, picks, season, last, foot, number }: MenuData) {
  const [colour, setColour] = useState(0);
  const [paint, setPaint] = useState<Paint>({ ...PAINTS[0].paint, number });
  const [menu, setMenu] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inset, setInset] = useState<Inset>({ left: 0, bottom: 0 });
  const toggle = useRef<HTMLButtonElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    // The lower corners cover this much of the picture.
    const measure = () => setInset({ left: 0, bottom: innerHeight * (innerWidth >= 1024 ? 0.1 : 0.4) });
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const wide = matchMedia("(width >= 64rem)"), close = () => setMenu(false);
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") { close(); toggle.current?.focus(); } };
    addEventListener("keydown", escape);
    document.documentElement.style.overflow = "hidden";
    wide.addEventListener("change", close);
    return () => {
      document.documentElement.style.overflow = "";
      wide.removeEventListener("change", close);
      removeEventListener("keydown", escape);
    };
  }, [menu]);

  const onStart = useCallback((still: boolean) => { setStarted(true); setPaused(still); }, []);
  const onMove = useCallback((lap: number) => {
    const [x, y] = track.points[Math.floor(lap * track.points.length) % track.points.length];
    for (const dot of dots.current) { dot?.setAttribute("cx", String(x)); dot?.setAttribute("cy", String(y)); }
  }, [track]);

  const garage: Pieces = {
    note: `Car ${number}`,
    title: "Your car",
    detail: `Number ${number}`,
    left: null,
    right: (
      <Panel>
        <p className="text-lg font-semibold">{PAINTS[colour].name}</p>
        <p className="mt-0.5 text-sm text-tarmac-soft">Your own paint, number and images come next.</p>
        <div role="group" aria-label="Car colour" className="mt-3 -ml-1.5 flex gap-1.5">
          {PAINTS.map(({ name, paint: p }, i) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={colour === i}
              onClick={() => { setColour(i); setPaint({ ...p, number }); }}
              className="group grid size-11 place-items-center rounded-full"
            >
              <span
                className="size-8 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)] outline-2 outline-offset-3 outline-transparent transition-[transform,outline-color] duration-150 group-active:scale-92 group-aria-pressed:outline-white"
                style={{ background: `linear-gradient(115deg, ${p.main} 64%, ${p.second} 64%)` }}
              />
            </button>
          ))}
        </div>
      </Panel>
    ),
  };

  const items: { view: Tab; label: string; note: string; body?: Pieces }[] = [
    { view: "picks", label: "Picks", note: picks.note, body: picks },
    { view: "garage", label: "Garage", note: garage.note, body: garage },
    { view: "season", label: "Season", note: season.note },
    ...(last ? [{ view: "last" as const, label: "Last race", note: last.note, body: last }] : []),
  ];
  // The address holds the view, so back, reload and links all land on the right one.
  const asked = useSearchParams().get("view");
  const current = items.find((item) => item.view === asked) ?? items[0], view = current.view;
  // The scene waits for a view that needs it, then stays loaded, paused, behind the season page.
  const [stage, setStage] = useState<View | null>(null);
  if (view !== "season" && view !== stage) setStage(view);
  const full = view === "season";

  function choose(next: Tab) {
    if (next !== view) history.pushState(null, "", next === "picks" ? "/" : `/?view=${next}`);
    setMenu(false);
    scrollTo(0, 0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-item]")].filter((b) => b.offsetParent);
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    buttons[(to + buttons.length) % buttons.length].focus();
  }

  return (
    <div className="look over relative flex min-h-svh flex-col bg-[#10151b] lg:h-svh lg:overflow-hidden">
      <div className={cx(full && "invisible")}>
        {stage && <Scene view={stage} paint={paint} onMove={onMove} onStart={onStart} inset={inset} paused={paused || menu || full} label="Your car lapping the Portimão circuit" />}
        {/* Just enough shade behind the title to read it against the sky. */}
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-64 bg-linear-to-b from-[#10151b]/65 to-transparent" />
      </div>

      <nav aria-label="Main" className={cx("relative z-30 max-lg:sticky max-lg:top-0 max-lg:px-3 max-lg:pt-2 lg:px-8 lg:pt-4", full && "bg-[#10151b]")}>
        <div className="relative z-10 flex h-14 items-center justify-between pl-3 lg:h-11 lg:pl-0">
          <p className="text-lg font-bold tracking-tight text-white lg:w-60">P22</p>
          <div onKeyDown={onKeyDown} className="flex gap-1 max-lg:hidden">
            {items.map((item) => (
              <button
                key={item.view}
                type="button"
                data-item
                aria-current={item.view === view ? "true" : undefined}
                onClick={() => choose(item.view)}
                className="h-11 rounded-full px-4 font-medium text-white/80 transition-colors duration-150 hover:text-white aria-[current]:bg-white/16 aria-[current]:text-white"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex w-60 justify-end gap-5 text-sm text-white/80 max-lg:hidden">{foot}</div>
          <button
            ref={toggle}
            type="button"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="main-menu"
            onClick={() => setMenu(!menu)}
            className="group grid size-11 place-items-center rounded-full bg-[#10151b]/60 transition-transform duration-100 active:scale-94 lg:hidden"
          >
            <span aria-hidden className="relative block h-2 w-4.5 *:absolute *:left-0 *:h-0.5 *:w-4.5 *:rounded-full *:bg-tarmac *:transition-transform *:duration-300">
              <span className="top-0 group-aria-expanded:translate-y-[3px] group-aria-expanded:rotate-45" />
              <span className="bottom-0 group-aria-expanded:-translate-y-[3px] group-aria-expanded:-rotate-45" />
            </span>
          </button>
        </div>

        <div id="main-menu" inert={!menu} data-open={menu} className="full-menu fixed inset-0 flex flex-col justify-end bg-[#10151b] px-6 pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:hidden">
          <Circuit track={track} dot={(el) => { dots.current[0] = el; }} className="full-menu-map pointer-events-none absolute top-19 right-5 h-20 w-17 text-white/60" />
          <ul onKeyDown={onKeyDown} className="relative">
            {items.map((item, i) => (
              <li key={item.view} className="full-menu-item" style={{ "--i": i } as CSSProperties}>
                <button
                  type="button"
                  data-item
                  aria-current={item.view === view ? "true" : undefined}
                  onClick={() => choose(item.view)}
                  className="group flex w-full flex-col py-[1.7svh] text-left transition-opacity duration-150 active:opacity-50"
                >
                  <span className="big flex items-center gap-3 text-[clamp(1.9rem,9vw,3rem)]">
                    {item.label}
                    <span aria-hidden className="hidden size-2.5 rounded-full bg-amir group-aria-[current]:block" />
                  </span>
                  <span className="mt-0.5 text-tarmac-soft">{item.note}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="full-menu-item relative mt-[2svh] flex gap-x-6 text-tarmac-soft" style={{ "--i": items.length } as CSSProperties}>{foot}</div>
        </div>
      </nav>

      {!current.body ? (
        // On desktop only this part scrolls, so the menu stays put.
        <div key={view} inert={menu} className="panels relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:[scrollbar-color:rgb(255_255_255/0.25)_transparent] lg:[scrollbar-gutter:stable] lg:[scrollbar-width:thin]">{season.page}</div>
      ) : (
      <div inert={menu} className="contents">
        <header className="relative px-6 pt-1 pr-28 text-white lg:px-8 lg:pt-5">
          <h1 className="big text-[1.6rem] text-balance lg:text-[clamp(1.75rem,1.75vw,2.6rem)]">{current.body.title}</h1>
          <p className="mt-1 text-[0.95rem] text-white/85 lg:mt-1.5 lg:text-base">{current.body.detail}</p>
        </header>

        <div className="absolute top-19 right-5 z-10 flex flex-col items-end gap-3 text-white lg:top-21 lg:right-9 lg:gap-4">
          {/* The dot is the car, right now. */}
          <Circuit track={track} dot={(el) => { dots.current[1] = el; }} className="h-20 w-17 lg:h-28 lg:w-22" />
          {started && (
            <button
              type="button"
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "Play the lap" : "Pause the lap"}
              className="grid size-11 place-items-center rounded-full bg-[#10151b]/60 text-white transition-transform duration-100 active:scale-94"
            >
              <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-current">
                {paused ? <path d="M5 3v10l8-5z" /> : <path d="M4.5 3h2.2v10H4.5zM9.3 3h2.2v10H9.3z" />}
              </svg>
            </button>
          )}
        </div>

        <div
          key={view}
          role="region"
          aria-label={current.label}
          className="panels relative mt-auto flex flex-col gap-3 px-3 pt-[15svh] pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:pt-0 lg:pb-8"
        >
          <div className="min-w-0 empty:hidden">{current.body.left}</div>
          <div className="min-w-0 lg:ml-auto lg:w-80">{current.body.right}</div>
        </div>
      </div>
      )}
    </div>
  );
}
