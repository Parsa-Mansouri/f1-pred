"use client";

import { MotionConfig, Reorder, useDragControls } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { SPRING } from "@/components/ui/motion";
import { Plate } from "@/components/ui/Plate";
import { Sheet } from "@/components/ui/Sheet";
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
}

/** Empty slots need their own ids so they can be reordered around like plates. */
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

  const [at, setAt] = useState<number | null>(null);
  const grid = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [said, setSaid] = useState("");
  useLayoutEffect(() => () => setAt(null), []);

  const filled = slots.filter((id) => !isEmpty(id));
  const complete = filled.length === size;
  const nameOf = (id: string) => {
    const d = driverById.get(id);
    return d ? `${d.firstName} ${d.lastName}` : "";
  };

  function choose(driverId: string) {
    if (at === null) return;
    const wasEmpty = isEmpty(slots[at]);
    const next = slots.with(at, driverId);
    setSlots(next);
    setSaid(`${nameOf(driverId)} in position ${at + 1}`);
    const following = wasEmpty
      ? [...next.keys()].map((i) => (at + 1 + i) % size).find((i) => isEmpty(next[i]))
      : undefined;
    if (following === undefined) close(at);
    else setAt(following);
  }

  function clear(index: number) {
    const token = Array.from({ length: size + 1 }, (_, i) => `_${i}`).find((t) => !slots.includes(t))!;
    setSlots(slots.with(index, token));
  }

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= size) return;
    const id = slots[index];
    setSlots(slots.with(index, slots[to]).with(to, id));
    setSaid(`${nameOf(id)} moved to position ${to + 1}`);
    // React may move the focused node, which drops focus.
    requestAnimationFrame(() =>
      list.current?.querySelector<HTMLElement>(`[data-id="${id}"] [data-move="${by}"]`)?.focus(),
    );
  }

  // The plate that opened the sheet may have been swapped out, so focus is sent to the slot itself.
  function close(index: number) {
    setAt(null);
    window.setTimeout(() => list.current?.querySelectorAll<HTMLElement>("[data-open]")[index]?.focus(), 60);
  }

  const chosen = at === null || isEmpty(slots[at]) ? undefined : slots[at];
  const notes = Object.fromEntries(slots.flatMap((id, i) => (isEmpty(id) ? [] : [[id, `P${i + 1}`]])));

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex gap-2 px-4 pt-2 pb-4">
        <div aria-hidden className="flex flex-col gap-1.5">
          {slots.map((_, i) => (
            <span key={i} className="display grid h-12 w-7 place-items-center text-3xl">
              {i + 1}
            </span>
          ))}
        </div>
        <Reorder.Group ref={list} axis="y" values={slots} onReorder={setSlots} className="flex min-w-0 flex-1 flex-col gap-1.5">
          {slots.map((id, i) => (
            <SlotRow
              key={id}
              id={id}
              index={i}
              size={size}
              list={list}
              driver={driverById.get(id)}
              team={teamFor(id)}
              onOpen={() => setAt(i)}
              onMove={(by) => move(i, by)}
            />
          ))}
        </Reorder.Group>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>

      <Sheet
        open={at !== null}
        onOpenChange={(open) => !open && at !== null && close(at)}
        title={`Position ${(at ?? 0) + 1}`}
        initialFocus={grid}
        description={
          <span className="flex gap-1">
            {slots.map((id, i) => (
              <span
                key={i}
                className={cx(
                  "rounded-plate grid h-9 min-w-0 flex-1 place-items-center",
                  i === at ? "bg-chalk text-night" : isEmpty(id) ? "bg-lift-2 text-chalk-soft" : "bg-lift text-chalk shadow-[inset_0_0_0_1px_var(--color-rule)]",
                )}
              >
                <span aria-hidden className="display text-lg">
                  {driverById.get(id)?.code ?? i + 1}
                </span>
                <span className="sr-only">
                  {i + 1}: {nameOf(id) || "empty"}.{" "}
                </span>
              </span>
            ))}
          </span>
        }
        footer={
          <Button
            variant="quiet"
            fullWidth
            disabled={!chosen}
            onClick={() => {
              if (at === null) return;
              clear(at);
              close(at);
            }}
          >
            Clear position {(at ?? 0) + 1}
          </Button>
        }
      >
        <DriverGrid
          label={`Choose position ${(at ?? 0) + 1}`}
          constructors={constructors}
          drivers={drivers}
          entries={entries}
          onSelect={choose}
          selectedIds={chosen ? [chosen] : []}
          disabledIds={filled.filter((id) => id !== chosen)}
          notes={notes}
          focusRef={grid}
        />
      </Sheet>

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
    </MotionConfig>
  );
}

function SlotRow({ id, index, size, list, driver, team, onOpen, onMove }: {
  id: string;
  index: number;
  size: number;
  list: React.RefObject<HTMLOListElement | null>;
  driver?: Driver;
  team?: Constructor;
  onOpen: () => void;
  onMove: (by: -1 | 1) => void;
}) {
  const controls = useDragControls();
  const who = driver ? `${driver.firstName} ${driver.lastName}` : "";
  const arrow = (by: -1 | 1) => {
    const stuck = by === -1 ? index === 0 : index === size - 1;
    return (
      <button
        type="button"
        data-move={by}
        aria-label={`Move ${who} ${by === -1 ? "up" : "down"}`}
        aria-disabled={stuck || undefined}
        onClick={() => onMove(by)}
        className={cx(
          "rounded-plate grid h-12 w-11 shrink-0 place-items-center",
          stuck ? "cursor-default! text-chalk-soft opacity-50" : "text-chalk active:bg-lift-2",
        )}
      >
        <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={by === -1 ? "m5 12 5-5 5 5" : "m5 8 5 5 5-5"} />
        </svg>
      </button>
    );
  };

  return (
    <Reorder.Item
      value={id}
      data-id={id}
      dragListener={false}
      dragControls={controls}
      dragConstraints={list}
      dragElastic={0.12}
      transition={SPRING}
      whileDrag={{ scale: 1.03 }}
      className="relative flex h-12 items-center gap-1 bg-night select-none"
    >
      {driver ? (
        <>
          <span
            aria-hidden
            onPointerDown={(event) => {
              event.preventDefault();
              controls.start(event);
            }}
            className="rounded-plate -ml-3 grid h-12 w-11 shrink-0 cursor-grab pl-3 touch-none place-items-center text-chalk-soft active:cursor-grabbing active:bg-lift-2"
          >
            <svg viewBox="0 0 20 20" className="size-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h12M4 13h12" />
            </svg>
          </span>
          <button
            type="button"
            data-open
            onClick={onOpen}
            aria-label={`Position ${index + 1}: ${who}, ${team?.name ?? ""}. Change`}
            className="rounded-plate ease-out-strong min-w-0 flex-1 transition-transform duration-100 active:scale-[0.98]"
          >
            <span aria-hidden>
              <Plate driver={driver} team={team} />
            </span>
          </button>
          {arrow(-1)}
          {arrow(1)}
        </>
      ) : (
        <button
          type="button"
          data-open
          onClick={onOpen}
          aria-label={`Position ${index + 1}, empty. Choose a driver`}
          className="rounded-plate ease-out-strong flex h-12 min-w-0 flex-1 items-center bg-lift-2 px-3 text-sm font-semibold text-chalk-soft shadow-[inset_0_2px_3px_rgb(20_22_31/0.14)] transition-transform duration-100 active:scale-[0.98]"
        >
          Choose a driver
        </button>
      )}
    </Reorder.Item>
  );
}
