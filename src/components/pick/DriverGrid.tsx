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
  /** Replaces a driver's last name, such as "P2" for one already on the board. */
  notes?: Record<string, string>;
  /** Attached to the cell that takes Tab, to hand to a Sheet's `initialFocus`. */
  focusRef?: Ref<HTMLButtonElement>;
}

/**
 * Every driver in a fixed 4-column pad. Teams are ordered by name and teammates by id,
 * so a driver keeps the same spot for as long as the entry list does.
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

  const cells = pairs.flatMap(({ team, members }, pair) =>
    members.map((driver, seat) => ({ team, driver, row: Math.floor(pair / 2), col: (pair % 2) * 2 + seat })),
  );

  const [focused, setFocused] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const has = (id: string | null | undefined) => cells.some((cell) => cell.driver.id === id);
  const tabStop =
    (has(focused) && focused) ||
    selectedIds.find(has) ||
    cells.find((cell) => !disabledIds.includes(cell.driver.id))?.driver.id ||
    cells[0]?.driver.id;

  function onKeyDown(event: KeyboardEvent, index: number) {
    const from = cells[index];
    const inRow = (row: number) =>
      cells.filter((cell) => cell.row === row).sort((a, b) => Math.abs(a.col - from.col) - Math.abs(b.col - from.col))[0];
    const to = {
      ArrowLeft: cells[index - 1],
      ArrowRight: cells[index + 1],
      ArrowUp: inRow(from.row - 1),
      ArrowDown: inRow(from.row + 1),
      Home: cells[0],
      End: cells.at(-1),
    }[event.key];
    if (to === undefined && !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    if (to) buttons.current.get(to.driver.id)?.focus();
  }

  let index = 0;
  return (
    <div role="group" aria-label={label} className="grid w-full grid-cols-2 gap-x-2.5 gap-y-1">
      {pairs.map(({ team, members }) => (
        <div key={`${team.id}-${members[0].id}`} className="grid min-w-0 grid-cols-2 gap-0.5">
          {members.map((driver) => {
            const at = index++;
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
                onKeyDown={(event) => onKeyDown(event, at)}
                className={cx(
                  "rounded-plate relative flex h-12 min-w-0 select-none flex-col items-center justify-center overflow-hidden pb-1",
                  "ease-out-strong transition-transform duration-100 [-webkit-touch-callout:none]",
                  disabled
                    ? "cursor-default! bg-lift-2 text-chalk-soft"
                    : selected
                      ? "bg-chalk text-night active:scale-95"
                      : "bg-lift text-chalk shadow-[inset_0_0_0_1px_var(--color-rule)] hover:bg-night active:scale-95 active:bg-lift-2",
                )}
              >
                <span className="display text-[1.375rem] leading-none">{driver.code}</span>
                <span className="w-full truncate px-0.5 text-center text-[0.6875rem] leading-[0.875rem]">
                  {note ?? driver.lastName}
                </span>
                <span
                  aria-hidden
                  className={cx("absolute inset-x-0 bottom-0 h-1", disabled && "opacity-40")}
                  style={{ background: team.colour }}
                />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
