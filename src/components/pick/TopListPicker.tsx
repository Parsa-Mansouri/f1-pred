"use client";

import { HelmetPic } from "@/components/ui/HelmetPic";
import type { Route } from "next";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { CloseIcon } from "@/components/ui/icons";
import { SPRING } from "@/components/ui/motion";
import { TopBar } from "@/components/ui/PageHeader";
import { Plate } from "@/components/ui/Plate";
import { carPhoto } from "@/lib/cars/photos";
import { lockTopList } from "@/lib/data/actions";
import type { TopListCategory } from "@/lib/scoring/score";
import type { Constructor, Driver, Entry, Slot } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { parseStored, useStored } from "./stored";

export interface TopListPickerProps {
  weekendId: number;
  category: TopListCategory;
  size: number;
  player: Slot;
  draft: string;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  /** "top 5", used in the button and the dialog. */
  noun: string;
  locker: string | null;
  title: string;
  weekendName: string;
  backHref: Route;
  countdown: ReactNode;
}

const PLACE = ["1st", "2nd", "3rd", "4th", "5th"];
const WIDE = "(width >= 64rem)";
const onWide = (notify: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** Empty slots need their own ids so they can be reordered around like drivers. */
const isEmpty = (id: string) => id.startsWith("_");

export function TopListPicker({ weekendId, category, size, player, draft, constructors, drivers, entries, noun, locker, title, weekendName, backHref, countdown }: TopListPickerProps) {
  const [stored, setStored] = useStored(draft);
  const driverById = new Map(drivers.map((d) => [d.id, d]));
  const entered = new Set(entries.map((e) => e.driverId));
  const teamFor = (id: string) => constructors.find((c) => c.id === entries.find((e) => e.driverId === id)?.constructorId);

  const saved = parseStored(stored).slots;
  const slots =
    Array.isArray(saved) && saved.length === size && new Set(saved).size === size &&
    saved.every((id): id is string => typeof id === "string" && (isEmpty(id) || entered.has(id)))
      ? saved
      : Array.from({ length: size }, (_, i) => `_${i}`);
  const setSlots = (next: string[]) => setStored(next.every(isEmpty) ? null : JSON.stringify({ slots: next }));

  /** The position tapped to be changed. Without one, the next driver goes in the first gap. */
  const [at, setAt] = useState<number | null>(null);
  const target = at ?? slots.findIndex(isEmpty);
  const list = useRef<HTMLOListElement>(null);
  const dragged = useRef(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  // The lock button sits in thumb reach on a phone and beside the grid on a wide screen.
  const wide = useSyncExternalStore(onWide, () => window.matchMedia(WIDE).matches, () => false);

  const filled = slots.filter((id) => !isEmpty(id));
  const complete = filled.length === size;
  const picked = at !== null && !isEmpty(slots[at]);
  const nameOf = (id: string) => {
    const d = driverById.get(id);
    return d ? `${d.firstName} ${d.lastName}` : "";
  };
  const spare = () => Array.from({ length: size + 1 }, (_, i) => `_${i}`).find((t) => !slots.includes(t))!;

  function choose(driverId: string) {
    const from = slots.indexOf(driverId);
    if (from >= 0) {
      // Another position is selected: the driver moves there. Otherwise tapping again takes them off.
      if (at !== null && at !== from) {
        setSlots(slots.with(at, driverId).with(from, slots[at]));
        setSaid(`${nameOf(driverId)} in position ${at + 1}`);
      } else {
        setSlots(slots.with(from, spare()));
        setSaid(`${nameOf(driverId)} removed from position ${from + 1}`);
      }
      setAt(null);
      return;
    }
    if (target < 0) return;
    const wasEmpty = isEmpty(slots[target]);
    const next = slots.with(target, driverId);
    setSlots(next);
    setSaid(`${nameOf(driverId)} in position ${target + 1}`);
    const following = wasEmpty ? [...next.keys()].map((i) => (target + 1 + i) % size).find((i) => isEmpty(next[i])) : undefined;
    setAt(following ?? null);
  }

  function remove(index: number) {
    setSlots(slots.with(index, spare()));
    setSaid(`${nameOf(slots[index])} removed from position ${index + 1}`);
    setAt(null);
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>("[data-open]")[index]?.focus());
  }

  /** Up and down swap neighbours. */
  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= size) return;
    const id = slots[index];
    setSlots(slots.with(index, slots[to]).with(to, id));
    setSaid(`${nameOf(id)} moved to position ${to + 1}`);
    if (at === index) setAt(to);
    // React may move the focused node, which drops focus.
    const button = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => {
      if (button?.isConnected) button.focus();
    });
  }

  /** A drag lifts one out and slots it in where it was dropped. */
  function drop(id: string, x: number, y: number) {
    const over = document
      .elementsFromPoint(x - window.scrollX, y - window.scrollY)
      .map((el) => el.closest<HTMLElement>("[data-slot]"))
      .find((el) => el && el.dataset.slot !== id)?.dataset.slot;
    if (!over) return;
    const to = slots.indexOf(over);
    const next = slots.filter((s) => s !== id);
    next.splice(to, 0, id);
    setSlots(next);
    setAt(null);
    setSaid(`${nameOf(id)} moved to position ${to + 1}`);
  }

  const notes = Object.fromEntries(slots.flatMap((id, i) => (isEmpty(id) ? [] : [[id, PLACE[i]]])));

  const lockBar = (
    <LockBar
      onGrid
      player={player}
      label={`Lock ${noun}`}
      ready={complete}
      note={complete ? "Not locked yet." : `${filled.length} of ${size} chosen${locker ? "." : ", not locked yet."}`}
      locker={locker}
      confirmTitle={`Lock your ${noun}?`}
      draft={draft}
      lock={() => lockTopList(weekendId, category, slots)}
      summary={
        <ol className="flex flex-col gap-1">
          {slots.map((id, i) => (
            <li key={id}>
              <Plate position={i + 1} driver={driverById.get(id)} team={teamFor(id)} size="sm" />
            </li>
          ))}
        </ol>
      }
    />
  );

  const photo = (id: string) => {
    const entry = entries.find((e) => e.driverId === id);
    return entry ? carPhoto("grid", entry.constructorId, entry.carNumber) : null;
  };
  // The cars seen from above are ready before they are chosen, so they roll straight in.
  useEffect(() => {
    const timer = setTimeout(() => entries.forEach((e) => {
      const src = carPhoto("grid", e.constructorId, e.carNumber);
      if (src) new window.Image().src = src;
    }), 1200);
    return () => clearTimeout(timer);
  }, [entries]);

  const shift = (index: number, by: -1 | 1) => {
    const stuck = by === -1 ? index === 0 : index === size - 1;
    return (
      <button
        type="button"
        aria-label={`Move ${nameOf(slots[index])} ${by === -1 ? "up" : "down"} a place`}
        aria-disabled={stuck || undefined}
        onClick={() => move(index, by)}
        className={cx("grid size-11 place-items-center rounded-full", stuck ? "cursor-default! opacity-40" : "hover:bg-chalk/12 active:bg-chalk/20")}
      >
        <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={by === -1 ? "m12 5-5 5 5 5" : "m8 5 5 5-5 5"} />
        </svg>
      </button>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div data-fits className="flex flex-1 flex-col bg-night text-chalk lg:h-svh lg:min-h-[40rem] lg:flex-none lg:overflow-hidden">
        <header className="pt-[env(safe-area-inset-top)] "><TopBar backHref={backHref} backLabel={`Back to the ${weekendName}`} /></header>

        <section aria-label={`Your ${noun}`} className="asphalt max-lg:sticky max-lg:top-0 max-lg:z-20 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[21vw_minmax(0,1fr)_16vw] lg:gap-x-[2vw] lg:px-8">
          <div className="flex items-baseline justify-between gap-3 px-3 pt-2 lg:block lg:px-0 lg:pt-[4svh]">
            <h1 className="title text-lg lg:text-[clamp(2.25rem,3.3vw,5.25rem)]">{title}</h1>
            <p className="mt-3 text-lg max-lg:hidden min-[100rem]:text-2xl">{weekendName}</p>
            <div className="lg:hidden">{countdown}</div>
          </div>

          <div className="flex min-h-0 flex-col lg:[container-type:size]">
            <ol ref={list} style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} className={cx("grid gap-1 px-2 pt-2 lg:min-h-0 lg:flex-1 lg:gap-[1vw] lg:px-0 lg:pt-[4cqh]", size === 3 && "mx-auto w-3/5")}>
              {slots.map((id, i) => {
                const driver = driverById.get(id), team = driver && teamFor(id), on = i === target, src = driver ? photo(id) : null;
                return (
                  <motion.li key={id} layout="position" transition={SPRING} data-slot={id} style={{ "--drop": i } as CSSProperties} className={cx("min-w-0 lg:mt-[calc(var(--drop)*2cqh)]", dragging === id && "z-10")}>
                    <motion.button
                      type="button"
                      data-open
                      drag={Boolean(driver)}
                      dragSnapToOrigin
                      dragElastic={1}
                      dragMomentum={false}
                      whileDrag={{ scale: 1.04 }}
                      onPointerDown={() => (dragged.current = false)}
                      onDragStart={() => {
                        dragged.current = true;
                        setDragging(id);
                      }}
                      onDragEnd={(_, info) => {
                        setDragging(null);
                        drop(id, info.point.x, info.point.y);
                      }}
                      onClick={() => {
                        if (dragged.current) return void (dragged.current = false);
                        setAt(at === i ? null : i);
                      }}
                      aria-pressed={on}
                      aria-label={driver ? `Position ${i + 1}: ${driver.firstName} ${driver.lastName}, ${team?.name ?? ""}. Change` : `Position ${i + 1}, empty. Choose a driver`}
                      className={cx("block w-full select-none rounded-lg text-center", driver && "cursor-grab touch-none active:cursor-grabbing")}
                    >
                      {/* A painted grid box: the front line and two short sides. */}
                      <span className={cx("relative grid h-[8.25rem] place-items-center rounded-t-sm max-lg:[@media(height<42rem)]:h-[6.25rem] lg:h-[66cqh]", on && "bg-linear-to-b from-chalk/16 to-transparent")}>
                        <span aria-hidden className={cx("absolute inset-x-[5%] top-0 h-6 border-3 border-b-0 transition-colors duration-150 lg:h-[11cqh] lg:border-[max(3px,0.9cqh)] lg:border-b-0", on ? "border-chalk" : "border-chalk/55")} />
                        {driver ? (
                          src ? (
                            <Image key={src} src={src} alt="" width={320} height={813} unoptimized draggable={false} className="roll-in pointer-events-none absolute top-1.5 h-[7.9rem] w-auto max-w-none max-lg:[@media(height<42rem)]:h-[6rem] lg:top-[2.6cqh] lg:h-[63cqh]" />
                          ) : (
                            <span aria-hidden className="h-3/4 w-1/3 rounded-full" style={{ background: team?.colour }} />
                          )
                        ) : (
                          <span aria-hidden className={cx("big text-6xl font-[800] [font-stretch:80%] lg:text-[34cqh]", on ? "text-chalk" : "text-chalk/40")}>{i + 1}</span>
                        )}
                      </span>
                      <span aria-hidden className="flex max-w-full items-center justify-center gap-[0.5vw] pt-0.5 text-sm font-semibold [font-stretch:75%] lg:pt-[1.6cqh] lg:text-[clamp(1.05rem,1.45vw,2.25rem)] lg:leading-tight lg:[font-stretch:100%]"><HelmetPic driverId={driver?.id} className="size-[1.35em] max-lg:hidden" /><span className="truncate">{driver?.lastName ?? (on ? "Next" : "Empty")}</span></span>
                      <span aria-hidden className="block text-base leading-tight text-chalk-soft max-lg:hidden min-[100rem]:text-xl">{PLACE[i]}</span>
                    </motion.button>
                  </motion.li>
                );
              })}
            </ol>
            {/* One line that never changes height: what to do next, or the controls for the car you tapped. */}
            <div className="flex h-11 shrink-0 items-center justify-center gap-1 px-3 text-sm max-lg:[@media(height<42rem)]:-mt-1 lg:mb-[1.5cqh] lg:text-base">
              {picked ? (
                <>
                  {shift(at, -1)}
                  <button type="button" aria-label={`Remove ${nameOf(slots[at])}`} onClick={() => remove(at)} className="flex h-11 items-center gap-1.5 rounded-full px-4 font-medium hover:bg-chalk/12 active:bg-chalk/20"><CloseIcon />Remove</button>
                  {shift(at, 1)}
                </>
              ) : (
                <p>{target >= 0 ? `Tap a driver for ${PLACE[target]}` : "Tap a car to move or remove it"}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between max-lg:hidden lg:py-[4svh]">
            <div className="text-right">{countdown}</div>
            {wide && lockBar}
          </div>
        </section>

        <div className="px-2.5 pt-3 pb-4 lg:shrink-0 lg:px-6 lg:pt-[1.8svh] lg:pb-[2.2svh]">
          <DriverGrid
            cars
            label={target >= 0 ? `Choose position ${target + 1}` : "All positions chosen. Tap a position to change it"}
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            onSelect={choose}
            selectedIds={filled}
            disabledIds={target < 0 ? entries.map((e) => e.driverId).filter((id) => !filled.includes(id)) : []}
            notes={notes}
          />
        </div>
        {!wide && lockBar}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </MotionConfig>
  );
}
