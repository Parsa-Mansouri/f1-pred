"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { Constructor, Driver, Entry } from "@/lib/types";

export interface TeamGridProps {
  label: string;
  /** Only the teams to offer. */
  teams: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  value: string | null;
  onValueChange: (constructorId: string) => void;
}

/** Teams as tiles under their colour, each naming its two drivers. */
export function TeamGrid({ label, teams, drivers, entries, value, onValueChange }: TeamGridProps) {
  const surname = new Map(drivers.map((d) => [d.id, d.lastName]));
  return (
    <div className="@container w-full">
      <RadioGroup
        aria-label={label}
        value={value ?? ""}
        onValueChange={(next) => onValueChange(next as string)}
        className="grid grid-cols-2 gap-1 @xl:grid-cols-3 @xl:gap-3 @6xl:grid-cols-4"
      >
        {teams
          .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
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
