"use client";

import { useState } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { setChampions } from "@/lib/data/actions";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { Confirm } from "./Confirm";

const SPLIT = "grid gap-6 px-5 py-8 lg:grid-cols-[minmax(20rem,30%)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-14";

/** Which title, small, over who takes it, big. */
function Chosen({ id, title, name }: { id: string; title: string; name?: string }) {
  return (
    <div>
      <h2 id={id} className="text-chalk-soft lg:text-lg">{title}</h2>
      <p role="status" className={cx("big mt-1 text-3xl wrap-break-word lg:mt-2 lg:text-5xl", !name && "text-chalk-soft")}>{name ?? "Not chosen"}</p>
    </div>
  );
}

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
      <section aria-labelledby="champion-driver" className={SPLIT}>
        <Chosen id="champion-driver" title="Drivers' champion" name={d && `${d.firstName} ${d.lastName}`} />
        <div className="max-sm:-mx-3"><DriverGrid
          roomy
          label="Drivers' champion"
          constructors={constructors}
          drivers={drivers}
          entries={entries}
          selectedIds={driver ? [driver] : []}
          onSelect={setDriver}
        /></div>
      </section>
      <section aria-labelledby="champion-team" className={cx(SPLIT, "bg-lift")}>
        <Chosen id="champion-team" title="Constructors' champion" name={c?.name} />
        <div role="group" aria-label="Constructors' champion" className="grid grid-cols-2 gap-2 sm:grid-cols-3 min-[100rem]:grid-cols-4">
          {constructors.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={team === x.id}
              onClick={() => setTeam(x.id)}
              className={cx(
                "flex min-h-24 min-w-0 flex-col items-start justify-between gap-3 rounded-2xl p-4 text-left font-medium leading-tight wrap-break-word transition-[transform,background-color] duration-150 active:scale-[0.98]",
                team === x.id ? "bg-chalk text-night" : "bg-lift-2 hover:bg-chalk/18",
              )}
            >
              <span aria-hidden className="h-1.5 w-12 rounded-full" style={{ background: x.colour }} />
              {x.name}
            </button>
          ))}
        </div>
      </section>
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
