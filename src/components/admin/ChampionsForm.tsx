"use client";

import { useState } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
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
      <div className="flex flex-col gap-5 px-4 py-2">
        <p className="text-sm text-chalk-soft">
          Set these when the season is over. They score both players&apos; title picks.
          {driverId ? " Champions are already set; saving replaces them." : ""}
        </p>
        <section aria-labelledby="champion-driver">
          <h2 id="champion-driver" className="pb-1.5 font-bold wrap-break-word">
            Drivers&apos; champion: {d ? `${d.firstName} ${d.lastName}` : "not chosen"}
          </h2>
          <DriverGrid
            label="Drivers' champion"
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            selectedIds={driver ? [driver] : []}
            onSelect={setDriver}
          />
        </section>
        <section aria-labelledby="champion-team">
          <h2 id="champion-team" className="pb-1.5 font-bold wrap-break-word">
            Constructors&apos; champion: {c?.name ?? "not chosen"}
          </h2>
          <div role="group" aria-labelledby="champion-team" className="grid grid-cols-2 gap-1">
            {constructors.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={team === x.id}
                onClick={() => setTeam(x.id)}
                className={cx(
                  "rounded-plate flex min-h-11 min-w-0 items-center gap-2 px-2 text-left text-sm font-semibold leading-tight wrap-break-word",
                  team === x.id ? "bg-chalk text-night" : "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)]",
                )}
              >
                <span aria-hidden className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: x.colour }} />
                {x.name}
              </button>
            ))}
          </div>
        </section>
      </div>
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
