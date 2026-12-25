"use client";

import { HelmetPic } from "@/components/ui/HelmetPic";
import Image from "next/image";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";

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
  /** The starting grid page: a picture of each car on its team's colour, one column a team on a wide screen. */
  cars?: boolean;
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
  cars = false,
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

  function sideways(id: string, by: -1 | 1) {
    const from = buttons.current.get(id)!.getBoundingClientRect();
    const row = order
      .map((other) => ({ other, box: buttons.current.get(other)!.getBoundingClientRect() }))
      .filter(({ box }) => Math.abs(box.top - from.top) < 4 && (box.left - from.left) * by > 4)
      .sort((a, b) => (a.box.left - b.box.left) * by)[0];
    return row?.other ?? order[order.indexOf(id) + by];
  }

  function onKeyDown(event: KeyboardEvent, id: string) {
    const keys: Record<string, () => string | undefined> = {
      ArrowLeft: () => sideways(id, -1),
      ArrowRight: () => sideways(id, 1),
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
        style={cars ? ({ "--teams": pairs.length } as CSSProperties) : undefined}
        className={cx("grid grid-cols-2", cars ? "gap-x-2 gap-y-3 lg:grid-cols-[repeat(var(--teams),minmax(0,1fr))] lg:gap-x-[0.45vw]" : "gap-x-2 gap-y-1", roomy && "@xl:gap-x-5 @xl:gap-y-4 @7xl:gap-x-8 @7xl:gap-y-10 @4xl:grid-cols-3 @7xl:grid-cols-4")}
      >
        {pairs.map(({ team, members }) => (
          <div key={`${team.id}-${members[0].id}`} className={cx("relative grid min-w-0 grid-cols-2", cars ? "content-start gap-1 lg:grid-cols-1" : "gap-px pl-[3px]")}>
            {cars
              ? <span aria-hidden className="col-span-full truncate px-0.5 text-sm text-chalk-soft [font-stretch:88%] min-[100rem]:text-base">{team.name}</span>
              : <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] rounded-full" style={{ background: team.colour }} />}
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
                  style={cars && !selected ? { background: `color-mix(in oklab, ${team.colour} 26%, white)` } : undefined}
                  className={cars ? cx(
                    "group relative flex h-[5.5rem] min-w-0 scroll-mt-72 select-none flex-col justify-end overflow-hidden rounded-lg px-1.5 pb-1 text-left leading-tight lg:h-[clamp(6.5rem,14.5svh,14rem)] lg:scroll-mt-0 lg:rounded-xl lg:px-[0.55vw] lg:pb-[0.9svh]",
                    "ease-out-strong transition-[transform,opacity] duration-150 [-webkit-touch-callout:none] focus-visible:outline-chalk",
                    selected ? "bg-chalk text-night" : "text-chalk",
                    disabled ? "cursor-default!" : "active:scale-96",
                  ) : cx(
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
                  {cars && <CarTile faded={disabled} src={carPhoto("tile", team.id, entries.find((e) => e.driverId === driver.id)?.carNumber ?? 0)} />}
                  {cars && <HelmetPic driverId={driver.id} className={cx("absolute top-1 left-1 size-6 lg:top-[0.8svh] lg:left-[0.45vw] lg:size-[clamp(1.5rem,2vw,3.25rem)]", disabled && "opacity-45")} />}
                  <span className={cars ? "relative w-full truncate text-sm font-semibold [font-stretch:80%] lg:text-[clamp(0.875rem,1.1vw,1.625rem)] lg:[font-stretch:92%]" : cx("w-full truncate text-sm font-medium [font-stretch:86%]", roomy && "@xl:text-lg @xl:[font-stretch:100%] @7xl:text-2xl")}>
                    {driver.lastName}
                  </span>
                  {cars ? note && <span className="big tabular absolute top-1 right-1.5 text-lg lg:top-[0.7svh] lg:right-[0.6vw] lg:text-[clamp(1.25rem,1.7vw,2.5rem)]">{note}</span> : <span className={cx("tabular w-full truncate text-sm", selected ? "font-medium text-night" : "text-chalk-soft", selected && note && roomy && "@xl:text-lg")}>
                    {note ?? driver.code}
                  </span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The car fills the tile above the name, nose to the right. Only the car fades when it can't be chosen. */
function CarTile({ src, faded }: { src: string | null; faded: boolean }) {
  return src && (
    <span aria-hidden className={cx("absolute inset-x-0 top-0 bottom-[1.55rem] lg:bottom-[clamp(1.75rem,4.2svh,3.5rem)]", faded && "opacity-45")}>
      <Image src={src} alt="" fill unoptimized draggable={false} className="ease-out-strong scale-108 object-contain object-bottom transition-transform duration-300 lg:group-hover:scale-116 motion-reduce:transition-none" />
    </span>
  );
}
