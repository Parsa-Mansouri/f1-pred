"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";
import type { Constructor, Driver, Entry } from "@/lib/types";

export interface TeamGridProps {
  label: string;
  /** Only the teams to offer. */
  teams: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  value: string | null;
  onValueChange: (constructorId: string) => void;
  /** The starting grid pages: both of a team's cars on its colour, in the same space as the driver tiles. */
  cars?: boolean;
}

/** Teams as tiles under their colour, each naming its two drivers. */
export function TeamGrid({ label, teams, drivers, entries, value, onValueChange, cars = false }: TeamGridProps) {
  const surname = new Map(drivers.map((d) => [d.id, d.lastName]));
  const sorted = teams.toSorted((a, b) => a.name.localeCompare(b.name, "en"));

  if (cars) {
    return (
      <RadioGroup
        aria-label={label}
        value={value ?? ""}
        onValueChange={(next) => onValueChange(next as string)}
        style={{ "--teams": sorted.length } as CSSProperties}
        className="grid w-full grid-cols-2 gap-x-2 gap-y-3 lg:grid-cols-[repeat(var(--teams),minmax(0,1fr))] lg:gap-x-[0.45vw]"
      >
        {sorted.map((team) => {
          const members = entries.filter((e) => e.constructorId === team.id).sort((a, b) => a.driverId.localeCompare(b.driverId, "en"));
          const on = value === team.id;
          return (
            <div key={team.id} className="flex min-w-0 flex-col gap-1">
              <span aria-hidden className="truncate px-0.5 text-sm text-chalk-soft [font-stretch:88%] min-[100rem]:text-base">{team.name}</span>
              <Radio.Root
                value={team.id}
                aria-label={`${team.name}: ${members.map((e) => surname.get(e.driverId)).join(" and ")}`}
                style={on ? undefined : { background: `color-mix(in oklab, ${team.colour} 26%, white)` }}
                className={cx(
                  "group ease-out-strong flex h-[5.5rem] min-w-0 cursor-pointer select-none gap-px overflow-hidden rounded-lg px-1 pb-1 transition-transform duration-150 active:scale-96 lg:h-[calc(2*clamp(6.5rem,14.5svh,14rem)+0.25rem)] lg:flex-col lg:rounded-xl lg:px-[0.45vw] lg:pb-[0.9svh]",
                  on && "bg-chalk text-night",
                )}
              >
                {members.map((e) => {
                  const src = carPhoto("tile", team.id, e.carNumber);
                  return (
                    <span key={e.driverId} className="flex min-w-0 flex-1 flex-col">
                      <span className="relative min-h-0 flex-1">
                        {src && <Image src={src} alt="" fill unoptimized draggable={false} className="ease-out-strong scale-108 object-contain object-bottom transition-transform duration-300 motion-reduce:transition-none lg:group-hover:scale-116" />}
                      </span>
                      <span className="truncate text-sm leading-tight font-semibold [font-stretch:80%] lg:text-[clamp(0.875rem,1.1vw,1.625rem)] lg:[font-stretch:92%]">{surname.get(e.driverId)}</span>
                    </span>
                  );
                })}
              </Radio.Root>
            </div>
          );
        })}
      </RadioGroup>
    );
  }
  return (
    <div className="@container w-full">
      <RadioGroup
        aria-label={label}
        value={value ?? ""}
        onValueChange={(next) => onValueChange(next as string)}
        className="grid grid-cols-2 gap-1 @xl:grid-cols-3 @xl:gap-3 @6xl:grid-cols-4"
      >
        {sorted
          .map((team) => (
            <Radio.Root
              key={team.id}
              value={team.id}
              className="ease-out-strong relative flex h-12 min-w-0 cursor-pointer select-none flex-col justify-center overflow-hidden rounded-md bg-lift pr-2 pl-3 leading-[1.15] transition-[transform,background-color] duration-100 hover:bg-lift-2 active:scale-95 data-checked:bg-chalk data-checked:text-night @xl:h-28 @xl:justify-end @xl:rounded-2xl @xl:p-4"
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-1 @xl:inset-x-0 @xl:bottom-auto @xl:h-1.5 @xl:w-auto" style={{ background: team.colour }} />
              <span className="truncate text-sm font-medium @xl:text-xl">{team.name}</span>
              <span className="truncate text-sm opacity-75 [font-stretch:86%] @xl:mt-1.5">
                {entries
                  .filter((e) => e.constructorId === team.id)
                  .map((e) => surname.get(e.driverId))
                  .join(", ")}
              </span>
            </Radio.Root>
          ))}
      </RadioGroup>
    </div>
  );
}
