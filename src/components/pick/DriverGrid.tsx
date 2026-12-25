"use client";

import { useRef, useState, type KeyboardEvent, type Ref } from "react";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { cx } from "@/components/ui/cx";

export interface DriverGridProps {
  /** Names the group for screen readers: "Choose your winner". */
  label: string;
  constructors: Constructor[];
  drivers: Driver[];
  /** Who is racing this weekend, and for whom. */
  entries: Entry[];
  /** A single tap or Enter commits. */
  onSelect: (driverId: string) => void;
  selectedIds?: readonly string[];
  /** Stay in place but cannot be chosen. */
  disabledIds?: readonly string[];
  /** Replaces a driver's code, such as "P2" for one already chosen. */
  notes?: Record<string, string>;
  /** Attached to the cell that takes Tab, to hand to a Sheet's `initialFocus`. */
  focusRef?: Ref<HTMLButtonElement>;
  /** For a page with room: larger cells and team names once the list is wide enough. */
  roomy?: boolean;
  /** On a sheet, where the usual cell colour would disappear. */
  raised?: boolean;
}

/**
 * Every driver, teammates joined by their team's edge. Narrow, two teams sit on each row, so the whole
 * field fits on a small phone. Teams are ordered by name and teammates by id, so a driver keeps the same
 * spot for as long as the entry list does.
 */
export function DriverGrid({
  label,
  constructors,
  drivers,
  entries,
  onSelect,
  selectedIds = [],
  disabledIds = [],
  notes,
  focusRef,
  roomy = false,
  raised = false,
}: DriverGridProps) {
  const byId = new Map(drivers.map((driver) => [driver.id, driver]));
  const pairs = [...constructors]
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap((team) => {
      const members = entries
        .filter((entry) => entry.constructorId === team.id)
        .flatMap((entry) => byId.get(entry.driverId) ?? [])
        .sort((a, b) => a.id.localeCompare(b.id, "en"));
      // A third car starts a pair of its own, so columns never shift.
      return Array.from({ length: Math.ceil(members.length / 2) }, (_, i) => ({
        team,
        members: members.slice(i * 2, i * 2 + 2),
      }));
    });
  const order = pairs.flatMap(({ members }) => members.map((d) => d.id));

  const [focused, setFocused] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const has = (id: string | null | undefined) => Boolean(id) && order.includes(id!);
  const tabStop =
    (has(focused) && focused) || selectedIds.find(has) || order.find((id) => !disabledIds.includes(id)) || order[0];

  // The columns change with the width, so up and down go by where cells actually are.
  function vertical(id: string, by: -1 | 1) {
    const from = buttons.current.get(id)!.getBoundingClientRect();
    return order
      .map((other) => ({ other, box: buttons.current.get(other)!.getBoundingClientRect() }))
      .filter(({ box }) => (box.top - from.top) * by > 4)
      .sort((a, b) => (a.box.top - b.box.top) * by || Math.abs(a.box.left - from.left) - Math.abs(b.box.left - from.left))[0]?.other;
  }

  function onKeyDown(event: KeyboardEvent, id: string) {
    const index = order.indexOf(id);
    const keys: Record<string, () => string | undefined> = {
      ArrowLeft: () => order[index - 1],
      ArrowRight: () => order[index + 1],
      ArrowUp: () => vertical(id, -1),
      ArrowDown: () => vertical(id, 1),
      Home: () => order[0],
      End: () => order.at(-1),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    const to = keys[event.key]();
    if (to) buttons.current.get(to)?.focus();
  }

  return (
    <div className="@container w-full">
      <div
        role="group"
        aria-label={label}
        className={cx("grid grid-cols-2 gap-x-2 gap-y-1", roomy && "@xl:gap-x-5 @xl:gap-y-4 @7xl:gap-x-8 @7xl:gap-y-10 @4xl:grid-cols-3 @7xl:grid-cols-4")}
      >
        {pairs.map(({ team, members }) => (
          <div key={`${team.id}-${members[0].id}`} className="relative grid min-w-0 grid-cols-2 gap-px pl-[3px]">
            <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] rounded-full" style={{ background: team.colour }} />
            {roomy && (
              <span aria-hidden className="col-span-2 hidden truncate pb-1.5 pl-2.5 text-sm text-chalk-soft @xl:block @7xl:text-lg">
                {team.name}
              </span>
            )}
            {members.map((driver, seat) => {
              const selected = selectedIds.includes(driver.id);
              const disabled = disabledIds.includes(driver.id);
              const note = notes?.[driver.id];
              return (
                <button
                  key={driver.id}
                  type="button"
                  ref={(node) => {
                    if (!node) return;
                    buttons.current.set(driver.id, node);
                    if (driver.id !== tabStop || !focusRef) return;
                    if (typeof focusRef === "function") focusRef(node);
                    else focusRef.current = node;
                  }}
                  tabIndex={driver.id === tabStop ? 0 : -1}
                  aria-pressed={selected}
                  aria-disabled={disabled || undefined}
                  aria-label={`${driver.firstName} ${driver.lastName}, ${team.name}${note ? `, ${note}` : ""}`}
                  onClick={() => !disabled && onSelect(driver.id)}
                  onFocus={() => setFocused(driver.id)}
                  onKeyDown={(event) => onKeyDown(event, driver.id)}
                  className={cx(
                    "flex h-12 min-w-0 scroll-mt-36 select-none flex-col justify-center overflow-hidden px-1.5 text-left leading-[1.15] lg:scroll-mt-4",
                    "ease-out-strong transition-transform duration-100 [-webkit-touch-callout:none]",
                    seat === 0 ? "rounded-l-md" : "rounded-r-md",
                    roomy && "@xl:h-16 @xl:px-3 @7xl:h-28 @7xl:px-4",
                    selected
                      ? "bg-chalk text-night"
                      : disabled
                        ? "bg-lift/50 text-chalk-soft/60"
                        : raised
                          ? "bg-lift-2 text-chalk hover:bg-rule active:bg-rule"
                          : "bg-lift text-chalk hover:bg-lift-2 active:bg-lift-2",
                    disabled ? "cursor-default!" : "active:scale-95",
                  )}
                >
                  <span className={cx("w-full truncate text-sm font-medium [font-stretch:86%]", roomy && "@xl:text-lg @xl:[font-stretch:100%] @7xl:text-2xl")}>
                    {driver.lastName}
                  </span>
                  <span className={cx("tabular w-full truncate text-sm", selected ? "font-medium text-night" : "text-chalk-soft", selected && note && roomy && "@xl:text-lg")}>
                    {note ?? driver.code}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
