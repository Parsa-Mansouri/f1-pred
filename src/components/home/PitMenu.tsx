"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Scene } from "@/components/scene/Scene";
import type { Paint } from "@/components/scene/car";
import type { Inset, View } from "@/components/scene/world";
import { cx } from "@/components/ui/cx";

/** What a menu item puts in the two lower corners. */
export interface Pieces { left: ReactNode; right: ReactNode }

export interface MenuData {
  track: { path: string; box: string; points: [number, number][] };
  header: ReactNode;
  picks: Pieces;
  season: Pieces;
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

export function PitMenu({ track, header, picks, season, last, foot, number }: MenuData) {
  const [view, setView] = useState<View>("picks");
  const [colour, setColour] = useState(0);
  const [paint, setPaint] = useState<Paint>({ ...PAINTS[0].paint, number });
  const dot = useRef<SVGCircleElement>(null);
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const pace = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const [inset, setInset] = useState<Inset>({ left: 0, bottom: 0 });
  useEffect(() => {
    // The lower corners cover this much of the picture.
    const measure = () => setInset(innerWidth >= 1024 ? { left: 0, bottom: innerHeight * 0.1 } : { left: 0, bottom: innerHeight * 0.34 });
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);

  const onMove = useCallback((lap: number, speed: number) => {
    const [x, y] = track.points[Math.floor(lap * track.points.length) % track.points.length];
    dot.current?.setAttribute("cx", String(x));
    dot.current?.setAttribute("cy", String(y));
    if (pace.current) pace.current.textContent = String(Math.round(speed * 3.6));
  }, [track]);

  const items: { view: View; label: string; body: Pieces }[] = [
    { view: "picks", label: "Picks", body: picks },
    {
      view: "garage", label: "Garage",
      body: {
        left: <p className="max-w-[26ch] text-lg lg:text-2xl">Try a colour on your car. Your own paint, number and images come next.</p>,
        right: (
          <div role="group" aria-label="Car colour" className="flex gap-1 lg:justify-end">
            {PAINTS.map(({ name, paint: p }, i) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={colour === i}
                onClick={() => { setColour(i); setPaint({ ...p, number }); }}
                className="group grid size-12 place-items-center"
              >
                <span
                  className="size-9 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)] outline-2 outline-offset-3 outline-transparent transition-transform duration-100 group-active:scale-90 group-aria-pressed:outline-tarmac"
                  style={{ background: `linear-gradient(115deg, ${p.main} 62%, ${p.second} 62%)` }}
                />
              </button>
            ))}
          </div>
        ),
      },
    },
    { view: "season", label: "Season", body: season },
    ...(last ? [{ view: "last" as const, label: "Last race", body: last }] : []),
  ];

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && menu) {
      setMenu(false);
      toggle.current?.focus();
      return;
    }
    if (!(event.target as HTMLElement).matches("[data-item]")) return;
    const buttons = [...list.current!.querySelectorAll<HTMLButtonElement>("[data-item]")];
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = buttons[(to + buttons.length) % buttons.length];
    next.focus();
  }

  return (
    <div className="look over relative flex min-h-svh flex-col lg:h-svh lg:overflow-hidden">
      <Scene view={view} paint={paint} onMove={onMove} inset={inset} label="Your car lapping the Portimão circuit" />
      {/* Dark only in the corners that hold text, so the middle stays clear for the car. */}
      <div aria-hidden className="over-shade pointer-events-none fixed inset-0" />

      <nav aria-label="Main" onKeyDown={onKeyDown} className="sticky top-0 z-30 bg-[#10151b]/92 lg:flex lg:items-center lg:px-10">
        <div className="flex min-h-14 items-center justify-between pr-2 pl-4 lg:mr-10 lg:p-0">
          <p className="wide text-2xl lg:text-3xl">P22</p>
          <button
            ref={toggle}
            type="button"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="main-menu"
            onClick={() => setMenu(!menu)}
            className="group grid size-12 place-items-center lg:hidden"
          >
            <span aria-hidden className="relative block h-3 w-6 *:absolute *:left-0 *:h-0.5 *:w-6 *:bg-white *:transition-transform *:duration-200">
              <span className="top-0 group-aria-expanded:translate-y-[5px] group-aria-expanded:rotate-45" />
              <span className="bottom-0 group-aria-expanded:-translate-y-[5px] group-aria-expanded:-rotate-45" />
            </span>
          </button>
        </div>
        <div id="main-menu" className={cx("flex-1 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:bg-[#10151b] max-lg:pb-3 lg:flex lg:items-center lg:justify-between", !menu && "max-lg:hidden")}>
          <div ref={list} className="flex flex-col lg:flex-row">
            {items.map((item) => (
              <button
                key={item.view}
                type="button"
                data-item
                aria-current={item.view === view ? "true" : undefined}
                onClick={() => { setView(item.view); setMenu(false); scrollTo(0, 0); }}
                className="min-h-14 px-4 text-left text-2xl font-semibold text-tarmac-soft transition-colors duration-150 hover:text-white aria-[current]:bg-white aria-[current]:text-[#141a21] lg:min-h-16 lg:px-6 lg:text-xl"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex gap-x-6 px-4 text-base font-medium max-lg:pt-3 lg:p-0">{foot}</div>
        </div>
      </nav>

      <header className="relative px-4 pt-4 pr-28 lg:px-10 lg:pt-8">{header}</header>

      {/* Like the small map in a racing game: the dot and the speed are the car's, right now. */}
      <div aria-hidden className="pointer-events-none absolute top-18 right-4 z-10 flex flex-col items-end lg:top-24 lg:right-10 lg:flex-row-reverse lg:gap-6">
        <svg viewBox={track.box} className="h-24 w-20 overflow-visible lg:h-52 lg:w-36">
          <path d={track.path} fill="none" stroke="#141a21" strokeWidth="50" strokeLinejoin="round" />
          <path d={track.path} fill="none" stroke="#fff" strokeWidth="22" strokeLinejoin="round" />
          <circle ref={dot} cx={track.points[0][0]} cy={track.points[0][1]} r="42" fill="var(--color-amir)" stroke="#141a21" strokeWidth="14" />
        </svg>
        <p className={cx("text-right max-lg:hidden", view === "garage" && "lg:invisible")}><span ref={pace} className="wide tabular block text-5xl">0</span>km/h</p>
      </div>

      {items.filter((item) => item.view === view).map((item) => (
        <div
          key={item.view}
          role="region"
          aria-label={item.label}
          className="relative mt-auto flex flex-col gap-4 px-4 pt-[34svh] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:pt-0 lg:pb-9 lg:text-lg"
        >
          <div className="min-w-0">{item.body.left}</div>
          <div className="min-w-0 lg:w-[clamp(24rem,27vw,36rem)]">{item.body.right}</div>
        </div>
      ))}
    </div>
  );
}

/** The one main button on the page. */
export function Go({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-14 w-full items-center justify-center rounded-full bg-white px-6 text-center text-lg font-semibold text-[#141a21] transition-[transform,background-color] duration-150 hover:bg-pit-deep active:scale-[0.98]">
      {children}
    </Link>
  );
}
