"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { placeFor } from "@/components/scene/places";
import { Scene } from "@/components/scene/Scene";
import { GaragePanel } from "@/components/garage/GaragePanel";
import { useGarage } from "@/components/garage/useGarage";
import type { Inset, View, World } from "@/components/scene/world";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { cx } from "@/components/ui/cx";
import { Mark } from "@/components/ui/Mark";
import type { CarDesign } from "@/lib/cars/design";

/** What a view shows: its title, the two lower corners, and one line for the phone menu. */
export interface Pieces { location?: string; title: string; detail: ReactNode; left: ReactNode; right: ReactNode; note: string }

type Tab = View | "season";

interface Outline { path: string; box: string; points: number[][] }

export interface MenuData {
  /** Each circuit from above, by location. */
  maps: Record<string, Outline>;
  picks: Pieces;
  /** A page of its own, without the 3D scene. */
  season: { note: string; page: ReactNode };
  last: Pieces | null;
  foot: ReactNode;
  cars: { mine: CarDesign; theirs: CarDesign; theirName: string; canSave: boolean };
}

function Circuit({ track, dot, className }: { track: Outline; dot: Ref<SVGCircleElement>; className: string }) {
  return (
    <svg aria-hidden viewBox={track.box} className={cx("overflow-visible", className)}>
      <path d={track.path} fill="none" stroke="currentColor" strokeWidth="20" strokeLinejoin="round" />
      <circle ref={dot} cx={track.points[0][0]} cy={track.points[0][1]} r="40" fill="var(--color-amir)" />
    </svg>
  );
}

export function PitMenu({ maps, picks, season, last, foot, cars }: MenuData) {
  // The address holds the view, so back, reload and links all land on the right one.
  const asked = useSearchParams().get("view"), inGarage = asked === "garage";
  const world = useRef<World | null>(null);
  const garage = useGarage(cars.mine, world, inGarage), { setScene } = garage;
  const onWorld = useCallback((made: World | null) => { world.current = made; setScene(made); }, [setScene]);
  const [menu, setMenu] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inset, setInset] = useState<Inset>({ left: 0, bottom: 0 });
  const toggle = useRef<HTMLButtonElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    // The lower corners cover this much of the picture. The garage panel is bigger: beside the car, or under it on a phone,
    // where the car sits between the title and the panel.
    const measure = () => {
      const wide = innerWidth >= 1024, rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setInset(inGarage ? { left: wide ? -30 * rem : 0, bottom: wide ? 0 : Math.max(9.5 * rem, innerHeight * 0.27) + 0.75 * rem } : { left: 0, bottom: innerHeight * (wide ? 0.1 : 0.4) });
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [inGarage]);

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

  const onStart = useCallback((still: boolean) => { setStarted(true); if (still) setPaused(true); }, []);
  // The garage and the season page keep whichever circuit was there, until a new weekend replaces it.
  const wanted = (asked === "last" && last ? last : picks).location ?? "";
  const [location, setLocation] = useState(wanted);
  if (wanted !== location && (!maps[location] || (asked !== "garage" && asked !== "season"))) setLocation(wanted);
  const track = maps[location] ?? maps[wanted];

  const onMove = useCallback((lap: number) => {
    const [x, y] = track.points[Math.floor(lap * track.points.length) % track.points.length];
    for (const dot of dots.current) { dot?.setAttribute("cx", String(x)); dot?.setAttribute("cy", String(y)); }
  }, [track]);

  const shown = garage.theirs ? cars.theirs : garage.design;
  const pit: Pieces = {
    note: `Car ${garage.design.number}`,
    title: garage.theirs ? `${cars.theirName}\u2019s car` : "Your car",
    detail: (
      <span role="group" aria-label="Whose car" className="-ml-1 flex gap-1">
        {[["Yours", false], [cars.theirName, true]].map(([name, theirs]) => (
          <button key={String(theirs)} type="button" aria-pressed={garage.theirs === theirs} onClick={() => garage.setTheirs(theirs as boolean)}
            className="h-11 rounded-full px-4 text-sm font-medium text-chalk/85 transition-colors duration-150 hover:text-chalk aria-pressed:bg-chalk aria-pressed:text-night">
            {name}
          </button>
        ))}
      </span>
    ),
    left: null,
    right: garage.theirs
      ? <p className="bg-night p-6 max-lg:rounded-t-3xl lg:h-full lg:p-8"><span className="big block text-6xl tabular lg:text-8xl">{cars.theirs.number}</span><span className="mt-3 block text-chalk-soft">Only {cars.theirName} can change this car.</span></p>
      : <GaragePanel garage={garage} canSave={cars.canSave} />,
  };

  const items: { view: Tab; label: string; note: string; body?: Pieces }[] = [
    { view: "picks", label: "Picks", note: picks.note, body: picks },
    { view: "garage", label: "Garage", note: pit.note, body: pit },
    { view: "season", label: "Season", note: season.note },
    ...(last ? [{ view: "last" as const, label: "Last race", note: last.note, body: last }] : []),
  ];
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
    <div data-fits className="relative flex min-h-svh flex-col bg-night lg:h-svh lg:overflow-hidden">
      <div className={cx(full && "invisible")}>
        <div aria-hidden className="asphalt fixed inset-0" />
        {stage && <Scene location={location} view={stage} design={view === "garage" ? shown : garage.design} rival={cars.theirs} selected={view === "garage" ? garage.selected : null} onWorld={onWorld} touch={view === "garage" ? { ...garage.touch, style: { touchAction: "none", cursor: "grab" } } : undefined} onMove={onMove} onStart={onStart} inset={inset} paused={paused || menu || full} label={view === "garage" ? `${garage.theirs ? cars.theirName : "Your"} car in the garage` : `Your car lapping the ${placeFor(location).name} circuit`} />}
        {/* Just enough shade behind the title to read it against the sky. */}
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-linear-to-b from-black/60 to-transparent" />
      </div>

      <nav aria-label="Main" className="relative z-30 bg-night max-lg:sticky max-lg:top-0 max-lg:px-3 lg:px-8">
        <div className={cx("relative z-10 flex h-14 items-center justify-between pl-2 lg:h-16 lg:pl-0", menu && "asphalt bg-transparent!")}>
          <div className="lg:w-60"><Mark className="h-5 text-chalk lg:h-5.5" /></div>
          <div onKeyDown={onKeyDown} className="flex gap-1 max-lg:hidden">
            {items.map((item) => (
              <button
                key={item.view}
                type="button"
                data-item
                aria-current={item.view === view ? "true" : undefined}
                onClick={() => choose(item.view)}
                className="h-11 rounded-full px-4 font-medium text-chalk-soft transition-colors duration-150 hover:bg-chalk/8 hover:text-chalk aria-[current]:bg-chalk/10 aria-[current]:text-chalk"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex w-60 justify-end max-lg:hidden"><AccountMenu /></div>
          <button
            ref={toggle}
            type="button"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="main-menu"
            onClick={() => setMenu(!menu)}
            className="group grid size-11 place-items-center rounded-full transition-transform duration-100 active:scale-94 lg:hidden"
          >
            <span aria-hidden className="relative block h-2 w-4.5 *:absolute *:left-0 *:h-0.5 *:w-4.5 *:rounded-full *:bg-chalk *:transition-transform *:duration-300">
              <span className="top-0 group-aria-expanded:translate-y-[3px] group-aria-expanded:rotate-45" />
              <span className="bottom-0 group-aria-expanded:-translate-y-[3px] group-aria-expanded:-rotate-45" />
            </span>
          </button>
        </div>

        <div id="main-menu" inert={!menu} data-open={menu} className="full-menu asphalt fixed inset-0 flex flex-col justify-end px-6 pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:hidden">
          <Circuit track={track} dot={(el) => { dots.current[0] = el; }} className="full-menu-map pointer-events-none absolute top-19 right-5 h-20 w-17 text-chalk/60" />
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
                  <span className="mt-0.5 text-chalk-soft">{item.note}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="full-menu-item relative mt-[2svh] flex gap-x-6 text-chalk-soft" style={{ "--i": items.length } as CSSProperties}>{foot}</div>
        </div>
      </nav>

      {!current.body ? (
        // On desktop only this part scrolls, so the menu stays put.
        <div key={view} inert={menu} className="panels relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:[scrollbar-color:rgb(21_25_29/0.3)_transparent] lg:[scrollbar-gutter:stable] lg:[scrollbar-width:thin]">{season.page}</div>
      ) : (
      <div inert={menu} className="contents">
        <header className={cx("asphalt relative bg-transparent! px-5 pt-4 lg:px-8 lg:pt-7", view === "garage" ? "max-lg:flex max-lg:items-center max-lg:justify-between max-lg:pr-3" : "pr-28")}>
          <h1 className="title text-[1.75rem] text-balance lg:text-[clamp(2rem,2.5vw,3.4rem)]">{current.body.title}</h1>
          <div className="mt-1 text-[0.95rem] text-chalk/85 lg:mt-1.5 lg:text-base">{current.body.detail}</div>
        </header>

        <div className={cx("asphalt absolute top-19 right-5 z-10 flex flex-col items-end gap-3 bg-transparent! lg:top-23 lg:right-9 lg:gap-4", view === "garage" && "hidden")}>
          {/* The dot is the car, right now. */}
          <Circuit track={track} dot={(el) => { dots.current[1] = el; }} className="h-20 w-17 lg:h-28 lg:w-22" />
          {started && (
            <button
              type="button"
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "Play the lap" : "Pause the lap"}
              className="grid size-11 place-items-center rounded-full bg-night/60 text-chalk transition-transform duration-100 active:scale-94"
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
          className={cx("panels pointer-events-none relative mt-auto", view === "garage" ? "max-lg:pt-[15svh] lg:absolute lg:top-16 lg:right-0 lg:bottom-0 lg:w-120" : "asphalt flex flex-col gap-3 bg-transparent! px-3 pt-[15svh] pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:pt-0 lg:pb-8")}
        >
          <div className="pointer-events-auto min-w-0 empty:hidden">{current.body.left}</div>
          <div className={cx("pointer-events-auto min-w-0", view === "garage" ? "lg:h-full" : "lg:ml-auto lg:w-84")}>{current.body.right}</div>
        </div>
      </div>
      )}
    </div>
  );
}
