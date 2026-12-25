"use client";

import { useState } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { Band } from "@/components/season/Band";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { setChampions } from "@/lib/data/actions";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { Confirm } from "./Confirm";

export function ChampionsForm({ entries, drivers, constructors, driverId, constructorId }: {
  entries: Entry[];
  drivers: Driver[];
  constructors: Constructor[];
  driverId: string | null;
  constructorId: string | null;
}) {
  const [driver, setDriver] = useState(driverId);
  const [team, setTeam] = useState(constructorId);
  const [ask, setAsk] = useState(false);
  const d = drivers.find((x) => x.id === driver);
  const c = constructors.find((x) => x.id === team);
  const changed = driver !== driverId || team !== constructorId;

  return (
    <>
      {/* The band's own top space would leave a hole under the page title. */}
      <div className="-mt-8 lg:-mt-16">
      <Band
        title="Drivers' champion"
        answer={<span className="big block text-3xl text-chalk wrap-break-word lg:text-6xl">{d ? `${d.firstName} ${d.lastName}` : "Not chosen"}</span>}
      >
        <div className="max-w-5xl">
          <DriverGrid
            label="Drivers' champion"
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            selectedIds={driver ? [driver] : []}
            onSelect={setDriver}
          />
        </div>
      </Band>
      </div>
      <Band
        raised
        title="Constructors' champion"
        answer={<span className="big block text-3xl text-chalk wrap-break-word lg:text-6xl">{c?.name ?? "Not chosen"}</span>}
      >
        <div role="group" aria-label="Constructors' champion" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 min-[100rem]:grid-cols-6">
          {constructors.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={team === x.id}
              onClick={() => setTeam(x.id)}
              className={cx(
                "flex min-h-24 min-w-0 flex-col items-start justify-between gap-3 rounded-2xl p-4 text-left font-medium leading-tight wrap-break-word transition-[transform,background-color] duration-150 active:scale-[0.98]",
                team === x.id ? "bg-chalk text-night" : "bg-lift-2 hover:bg-white/18",
              )}
            >
              <span aria-hidden className="h-1.5 w-12 rounded-full" style={{ background: x.colour }} />
              {x.name}
            </button>
          ))}
        </div>
      </Band>
      <BottomBar>
        <Button size="lg" disabled={!d || !c || !changed} onClick={() => setAsk(true)}>Save champions</Button>
      </BottomBar>
      <Confirm
        open={ask}
        onOpenChange={setAsk}
        title="Save champions?"
        description={`${d?.firstName} ${d?.lastName} and ${c?.name}. This scores both players' title picks and changes the season total.`}
        confirmLabel="Save"
        action={() => setChampions(driver!, team!)}
        wording={{ invalid_pick: "The season isn't set up yet, or that team doesn't exist." }}
        done="Champions saved"
      />
    </>
  );
}
