"use client";

import { motion, MotionConfig } from "motion/react";
import { useRef, useState } from "react";
import { cx } from "@/components/ui/cx";
import { CloseIcon } from "@/components/ui/icons";
import { SPRING } from "@/components/ui/motion";
import { Plate } from "@/components/ui/Plate";
import { lockTopList } from "@/lib/data/actions";
import type { TopListCategory } from "@/lib/scoring/score";
import type { Constructor, Driver, Entry, Slot } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { PickLayout } from "./PickLayout";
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
}

/** Empty slots need their own ids so they can be reordered around like drivers. */
const isEmpty = (id: string) => id.startsWith("_");

export function TopListPicker({ weekendId, category, size, player, draft, constructors, drivers, entries, noun, locker }: TopListPickerProps) {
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

  const notes = Object.fromEntries(slots.flatMap((id, i) => (isEmpty(id) ? [] : [[id, `P${i + 1}`]])));

  const arrow = (index: number, by: -1 | 1, who: string, className: string) => {
    const stuck = by === -1 ? index === 0 : index === size - 1;
    return (
      <button
        type="button"
        aria-label={`Move ${who} ${by === -1 ? "up" : "down"}`}
        aria-disabled={stuck || undefined}
        onClick={() => move(index, by)}
        className={cx("place-items-center rounded-plate", stuck ? "cursor-default! text-chalk-soft opacity-40" : "hover:bg-lift-2 active:bg-rule", className)}
      >
        <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={by === -1 ? "m5 12 5-5 5 5" : "m5 8 5 5 5-5"} />
        </svg>
      </button>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <PickLayout
        lead={
          <>
            <div className="hidden items-baseline justify-between gap-3 px-1 pb-3 lg:flex">
              <h2 className="big text-3xl">Your {noun}</h2>
              <p className="tabular text-chalk-soft">{filled.length} of {size}</p>
            </div>
            <ol ref={list} className={cx("grid gap-1.5 lg:flex lg:flex-col", size === 3 ? "grid-cols-2" : "grid-cols-3")}>
              {slots.map((id, i) => {
                const driver = driverById.get(id);
                const team = driver && teamFor(id);
                const on = i === target;
                return (
                  <motion.li
                    key={id}
                    layout="position"
                    transition={SPRING}
                    data-slot={id}
                    className={cx("relative flex min-w-0 items-center gap-1", dragging === id && "z-10")}
                  >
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
                      className={cx(
                        "relative flex h-12 min-w-0 flex-1 select-none items-center gap-1.5 overflow-hidden rounded-plate pr-1 pl-2.5 text-left lg:h-[clamp(3.5rem,7.5svh,6rem)] lg:gap-4 lg:pl-5",
                        driver ? "cursor-grab touch-none bg-lift-2 active:cursor-grabbing" : "border border-dashed border-rule",
                        on && "outline-2 -outline-offset-2 outline-chalk",
                      )}
                    >
                      {team && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] lg:w-1.5" style={{ background: team.colour }} />}
                      <span aria-hidden className={cx("big tabular shrink-0 text-2xl lg:w-8 lg:text-4xl", !driver && "text-chalk-soft")}>{i + 1}</span>
                      <span aria-hidden className="min-w-0 flex-1">
                        {driver ? (
                          <>
                            <span className="block truncate text-sm font-medium [font-stretch:86%] lg:text-2xl lg:[font-stretch:100%]">{driver.lastName}</span>
                            <span className="hidden truncate text-sm text-chalk-soft lg:block">{team?.name}</span>
                          </>
                        ) : (
                          <span className="block truncate text-sm text-chalk-soft lg:text-base">{on ? "Tap a driver" : "Empty"}</span>
                        )}
                      </span>
                    </motion.button>
                    {driver && (
                      <span className="flex shrink-0 max-lg:hidden">
                        {arrow(i, -1, `${driver.firstName} ${driver.lastName}`, "grid size-11")}
                        {arrow(i, 1, `${driver.firstName} ${driver.lastName}`, "grid size-11")}
                        <button type="button" aria-label={`Remove ${nameOf(id)}`} onClick={() => remove(i)} className="grid size-11 place-items-center rounded-plate text-chalk-soft hover:bg-lift-2">
                          <CloseIcon />
                        </button>
                      </span>
                    )}
                  </motion.li>
                );
              })}
              {/* The spare cell of a phone's grid: the count, or arrows for the position you tapped. */}
              <li className="flex h-12 min-w-0 items-center justify-center lg:hidden">
                {picked ? (
                  <>
                    {arrow(at, -1, nameOf(slots[at]), "grid h-12 flex-1")}
                    {arrow(at, 1, nameOf(slots[at]), "grid h-12 flex-1")}
                  </>
                ) : (
                  <span className="tabular text-sm text-chalk-soft">{filled.length} of {size}</span>
                )}
              </li>
            </ol>
          </>
        }
        lock={
          <LockBar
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
        }
      >
        <DriverGrid
          roomy
          label={target >= 0 ? `Choose position ${target + 1}` : "All positions chosen. Tap a position to change it"}
          constructors={constructors}
          drivers={drivers}
          entries={entries}
          onSelect={choose}
          selectedIds={filled}
          disabledIds={target < 0 ? entries.map((e) => e.driverId).filter((id) => !filled.includes(id)) : []}
          notes={notes}
        />
      </PickLayout>
      <p role="status" className="sr-only">
        {said}
      </p>
    </MotionConfig>
  );
}
