"use client";

import { useRef, useState, type KeyboardEvent, type Ref } from "react";
import { cx } from "@/components/ui/cx";
import type { Constructor, Driver, Entry } from "@/lib/types";

/**
 * Every driver, two teams to a row, built to be hit in a hurry. Teams are ordered by name and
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
  const cells = pairs.flatMap(({ members }, pair) =>
    members.map((driver, seat) => ({ driver, row: Math.floor(pair / 2), col: (pair % 2) * 2 + seat })),
  );

  const [focused, setFocused] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const has = (id: string | null) => cells.some((cell) => cell.driver.id === id);
  const tabStop =
    (has(focused) && focused) ||
    (has(selectedId) && selectedId) ||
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
    <div role="group" aria-label={label} className="grid w-full grid-cols-2 gap-x-3 gap-y-2 lg:gap-x-6 lg:gap-y-3">
      {pairs.map(({ team, members }) => (
        <div key={`${team.id}-${members[0].id}`} className="min-w-0">
          {/* Short screens keep the colour and drop the name. */}
          <p aria-hidden className="hidden truncate text-sm leading-5 text-chalk-soft [@media(min-height:44rem)]:block">
            {team.shortName}
          </p>
          <span aria-hidden className="mb-0.5 block h-1 rounded-full" style={{ background: team.colour }} />
          <div className="grid grid-cols-2 gap-1">
            {members.map((driver) => {
              const at = index++;
              const selected = selectedId === driver.id;
              const disabled = disabledIds.includes(driver.id);
              const note = notes[driver.id];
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
                  className={cx(
                    "flex h-12 min-w-0 flex-col items-center justify-center rounded-xl select-none [-webkit-touch-callout:none] [@media(min-height:44rem)]:h-14 lg:[@media(min-height:44rem)]:h-[clamp(3.5rem,8svh,6rem)]",
                    "transition-transform duration-100 ease-out-strong",
                    selected
                      ? "bg-chalk text-night"
                      : disabled
                        ? "cursor-default! bg-lift text-chalk-soft"
                        : "bg-lift-2 text-chalk hover:bg-rule active:scale-95 active:bg-rule",
                  )}
                >
                  <span className="w-full truncate px-0.5 text-center text-sm leading-5 font-medium tracking-tight lg:text-lg lg:leading-6">
                    {driver.lastName}
                  </span>
                  <span className={cx("text-sm leading-4", selected ? "text-night" : "text-chalk-soft")}>{note ?? driver.code}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
