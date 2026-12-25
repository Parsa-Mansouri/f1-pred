"use client";

import Image from "next/image";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";
import type { Constructor, Driver, Entry } from "@/lib/types";

/**
 * Every driver on their team's colour, built to be hit in a hurry: two teams to a row on a phone, a column
 * a team on a wide screen. Teams are ordered by name and
 * teammates by id, so a driver keeps the same spot for as long as the entry list does.
 */
export function Pad({ label, constructors, drivers, entries, onSelect, selectedId, disabledIds, notes, focusRef }: {
  /** Names the group for screen readers. */
  label: string;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  /** A single tap or Enter commits. */
  onSelect: (driverId: string) => void;
  selectedId: string | null;
  /** Stay in place but cannot be chosen. */
  disabledIds: readonly string[];
  /** Replaces a driver's code, such as "Roll 1" for one already used. */
  notes: Record<string, string>;
  /** Attached to the cell that takes Tab. */
  focusRef: Ref<HTMLButtonElement>;
}) {
  const byId = new Map(drivers.map((driver) => [driver.id, driver]));
  const pairs = [...constructors]
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap((team) => {
      const members = entries
        .filter((entry) => entry.constructorId === team.id)
        .flatMap((entry) => byId.get(entry.driverId) ?? [])
        .sort((a, b) => a.id.localeCompare(b.id, "en"));
      // A third car starts a pair of its own, so columns never shift.
      return Array.from({ length: Math.ceil(members.length / 2) }, (_, i) => ({ team, members: members.slice(i * 2, i * 2 + 2) }));
    });
  const cells = pairs.flatMap(({ members }) => members);
  const [focused, setFocused] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const has = (id: string | null) => cells.some((driver) => driver.id === id);
  const tabStop =
    (has(focused) && focused) ||
    (has(selectedId) && selectedId) ||
    cells.find((driver) => !disabledIds.includes(driver.id))?.id ||
    cells[0]?.id;

  // The columns change with the width, so the arrows go by where the cells actually are.
  function onKeyDown(event: KeyboardEvent, index: number) {
    const box = (at: number) => buttons.current.get(cells[at].id)!.getBoundingClientRect();
    const near = (by: -1 | 1, axis: "top" | "left") => {
      const from = box(index);
      const other = axis === "top" ? "left" : "top";
      return cells
        .map((driver, at) => ({ driver, rect: box(at) }))
        .filter(({ rect }) => (rect[axis] - from[axis]) * by > 4 && (axis === "top" || Math.abs(rect.top - from.top) < 4))
        .sort((a, b) => (a.rect[axis] - b.rect[axis]) * by || Math.abs(a.rect[other] - from[other]) - Math.abs(b.rect[other] - from[other]))[0]?.driver;
    };
    const keys: Record<string, () => Driver | undefined> = {
      ArrowLeft: () => near(-1, "left") ?? cells[index - 1],
      ArrowRight: () => near(1, "left") ?? cells[index + 1],
      ArrowUp: () => near(-1, "top"),
      ArrowDown: () => near(1, "top"),
      Home: () => cells[0],
      End: () => cells.at(-1),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    const to = keys[event.key]();
    if (to) buttons.current.get(to.id)?.focus();
  }

  let index = 0;
  return (
    <div
      role="group"
      aria-label={label}
      style={{ "--teams": pairs.length } as CSSProperties}
      className="grid w-full grid-cols-2 gap-x-2 gap-y-1.5 lg:grid-cols-[repeat(var(--teams),minmax(0,1fr))] lg:gap-x-[0.45vw]"
    >
      {pairs.map(({ team, members }) => (
        <div key={`${team.id}-${members[0].id}`} className="min-w-0">
          {/* Short screens keep the colours and drop the name. */}
          <p aria-hidden className="hidden truncate px-0.5 text-sm leading-5 text-chalk-soft [font-stretch:88%] [@media(min-height:44rem)]:block">
            {team.shortName}
          </p>
          <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {members.map((driver) => {
              const at = index++;
              const selected = selectedId === driver.id;
              const disabled = disabledIds.includes(driver.id);
              const note = notes[driver.id];
              const src = carPhoto("tile", team.id, entries.find((e) => e.driverId === driver.id)?.carNumber ?? 0);
              return (
                <button
                  key={driver.id}
                  type="button"
                  ref={(node) => {
                    if (!node) return;
                    buttons.current.set(driver.id, node);
                    if (driver.id !== tabStop) return;
                    if (typeof focusRef === "function") focusRef(node);
                    else if (focusRef) focusRef.current = node;
                  }}
                  tabIndex={driver.id === tabStop ? 0 : -1}
                  aria-pressed={selected}
                  aria-disabled={disabled || undefined}
                  aria-label={`${driver.firstName} ${driver.lastName}, ${team.name}${note ? `, ${note}` : ""}`}
                  onClick={() => !disabled && onSelect(driver.id)}
                  onFocus={() => setFocused(driver.id)}
                  onKeyDown={(event) => onKeyDown(event, at)}
                  style={selected ? undefined : { background: `color-mix(in oklab, ${team.colour} 26%, white)` }}
                  className={cx(
                    "flex h-11 min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg select-none [-webkit-touch-callout:none] [@media(min-height:44rem)]:h-13",
                    "lg:h-[clamp(5rem,13svh,13rem)]! lg:items-start lg:justify-end lg:rounded-xl lg:px-[0.55vw] lg:pb-[0.8svh]",
                    "ease-out-strong transition-transform duration-75",
                    selected ? "bg-chalk text-night" : "text-chalk",
                    disabled ? cx("cursor-default!", note ? "opacity-40" : "opacity-60") : "active:scale-95",
                  )}
                >
                  {src && (
                    <span aria-hidden className="relative hidden w-full min-h-0 flex-1 lg:block">
                      <Image src={src} alt="" fill unoptimized draggable={false} className="scale-108 object-contain object-bottom" />
                    </span>
                  )}
                  <span className="w-full truncate px-0.5 text-center text-sm leading-4 font-semibold [font-stretch:78%] lg:px-0 lg:text-left lg:text-[clamp(0.875rem,1.1vw,1.625rem)] lg:leading-tight lg:[font-stretch:92%]">
                    {driver.lastName}
                  </span>
                  {note && <span className="text-sm leading-4">{note}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
