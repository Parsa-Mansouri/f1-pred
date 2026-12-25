"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { Car, tint } from "./Car";

/** Teams as their two cars on their colour: one row across a wide screen. */
export function TitleTeamGrid({ label, teams, drivers, entries, value, onValueChange }: {
  label: string;
  teams: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  value: string | null;
  onValueChange: (constructorId: string) => void;
}) {
  const surname = new Map(drivers.map((d) => [d.id, d.lastName]));
  const racing = teams.filter((t) => entries.some((e) => e.constructorId === t.id)).sort((a, b) => a.name.localeCompare(b.name, "en"));
  return (
    <RadioGroup
      aria-label={label}
      value={value ?? ""}
      onValueChange={(next) => onValueChange(next as string)}
      style={{ "--teams": racing.length } as React.CSSProperties}
      className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-[repeat(var(--teams),minmax(0,1fr))] lg:gap-[0.45vw]"
    >
      {racing.map((team) => {
        const own = entries.filter((e) => e.constructorId === team.id).slice(0, 2);
        return (
          <Radio.Root
            key={team.id}
            value={team.id}
            aria-label={`${team.name}, ${own.map((e) => surname.get(e.driverId)).join(" and ")}`}
            style={{ "--tint": tint(team.colour) } as React.CSSProperties}
            className="group ease-out-strong flex h-28 min-w-0 cursor-pointer scroll-mt-72 scroll-mb-28 select-none flex-col justify-end overflow-hidden rounded-lg bg-(--tint) px-1.5 pb-1 text-left text-chalk transition-transform duration-150 focus-visible:outline-chalk active:scale-96 data-checked:bg-chalk data-checked:text-night lg:h-[clamp(5.5rem,11.5svh,12rem)] lg:scroll-m-0 lg:rounded-xl lg:px-[0.55vw] lg:pb-[0.9svh]"
          >
            <span aria-hidden className="flex min-h-0 flex-1 items-center -space-x-[18%] pt-1">
              {own.map((e) => (
                <Car key={e.driverId} constructorId={team.id} number={e.carNumber} colour={team.colour} className="h-full min-w-0 flex-1 scale-110 transition-transform duration-300 lg:group-hover:scale-120 motion-reduce:transition-none" />
              ))}
            </span>
            <span className="truncate text-sm font-semibold [font-stretch:80%] lg:text-[clamp(0.875rem,1.1vw,1.625rem)] lg:[font-stretch:92%]">{team.shortName}</span>
          </Radio.Root>
        );
      })}
    </RadioGroup>
  );
}
