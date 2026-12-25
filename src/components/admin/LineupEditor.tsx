"use client";

import { useState } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Sheet } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { TextField } from "@/components/ui/TextField";
import { addDriver, removeEntry, setEntry } from "@/lib/data/actions";
import type { Constructor, Driver, Entry } from "@/lib/types";
import { Confirm } from "./Confirm";
import { ROW } from "./styles";

const slug = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

const choice = (on: boolean) =>
  cx("rounded-plate min-h-11 min-w-0 px-2 py-1 text-sm font-semibold leading-tight wrap-break-word",
    on ? "bg-chalk text-night" : "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)]");

export function LineupEditor({ weekendId, weekendName, entries, drivers, constructors, withResults }: {
  weekendId: number;
  weekendName: string;
  entries: Entry[];
  drivers: Driver[];
  constructors: Constructor[];
  withResults: string[];
}) {
  // What the sheet is for: a driver already entered, or null when adding one.
  const [target, setTarget] = useState<Entry | null>(null);
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<"add" | "remove" | "create" | null>(null);
  const [view, setView] = useState<"pick" | "new">("pick");
  const [incoming, setIncoming] = useState<string | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const [number, setNumber] = useState("");
  const [fresh, setFresh] = useState({ first: "", last: "", code: "" });
  const [tried, setTried] = useState(false);

  const driverOf = (id: string) => drivers.find((d) => d.id === id);
  const nameOf = (id: string) => {
    const d = driverOf(id);
    return d ? `${d.firstName} ${d.lastName}` : id;
  };
  const teamName = (id: string | null) => constructors.find((c) => c.id === id)?.name ?? "";
  const free = drivers.filter((d) => !entries.some((e) => e.driverId === d.id));

  const carNumber = Number(number);
  const numberOwner = entries.find((e) => e.carNumber === carNumber && e.driverId !== target?.driverId);
  const numberError = !/^\d{1,2}$/.test(number) || carNumber < 1
    ? "A number from 1 to 99."
    : numberOwner ? `${nameOf(numberOwner.driverId)} already has ${carNumber}.` : null;

  const slugId = slug(fresh.last);
  const newId = drivers.some((d) => d.id === slugId) ? `${slug(fresh.first)}_${slugId}` : slugId;
  const freshReady = slug(fresh.first) && slugId && /^[A-Z]{3}$/.test(fresh.code);
  const codeOwner = drivers.find((d) => d.code === fresh.code);

  function start(entry: Entry | null) {
    setTarget(entry);
    setIncoming(null);
    setTeam(entry?.constructorId ?? null);
    setNumber(entry ? String(entry.carNumber) : "");
    setView("pick");
    setTried(false);
    setOpen(true);
  }
  const confirm = (next: "add" | "remove" | "create") => {
    setOpen(false);
    setAsk(next);
  };
  // Closing a confirmation returns to the sheet for "create", and ends the job otherwise.
  const close = (next: boolean) => !next && setAsk(null);

  async function swap() {
    if (target) {
      const removed = await removeEntry(weekendId, target.driverId);
      // A second try finds the old driver already gone, which is fine.
      if (!removed.ok && entries.some((e) => e.driverId === target.driverId)) return removed;
    }
    return setEntry(weekendId, incoming!, team!, carNumber);
  }

  return (
    <>
      <div className="flex flex-col gap-4 px-4 py-4">
        {constructors.map((c) => {
          const members = entries.filter((e) => e.constructorId === c.id);
          return (
            <section key={c.id} aria-labelledby={`team-${c.id}`}>
              <h2 id={`team-${c.id}`} className="pb-1 font-bold wrap-break-word">{c.name}</h2>
              {members.length === 0 && <p className="text-sm text-chalk-soft">No drivers entered.</p>}
              <ul className="flex flex-col gap-1.5">
                {members.map((e) => (
                  <li key={e.driverId}>
                    <button type="button" className={ROW} onClick={() => start(e)}>
                      <span className="display w-8 shrink-0 text-center text-2xl">{e.carNumber}</span>
                      <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                      <span className="display shrink-0 text-xl">{driverOf(e.driverId)?.code}</span>
                      <span className="min-w-0 flex-1 truncate">{nameOf(e.driverId)}</span>
                      <span className="shrink-0 text-sm text-chalk-soft">Change</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <BottomBar>
        <Button size="lg" onClick={() => start(null)}>Add a driver</Button>
      </BottomBar>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={target ? `Replace ${driverOf(target.driverId)?.lastName}` : "Add a driver"}
        footer={
          view === "pick" ? (
            <Button
              fullWidth
              onClick={() => {
                setTried(true);
                if (incoming && team && !numberError) confirm("add");
              }}
            >
              {target ? "Replace driver" : "Add to this weekend"}
            </Button>
          ) : (
            <Button
              fullWidth
              onClick={() => {
                setTried(true);
                if (freshReady) confirm("create");
              }}
            >
              Create driver
            </Button>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {target && withResults.includes(target.driverId) && (
            <p className="text-sm text-chalk-soft">
              {nameOf(target.driverId)} already has a result this weekend, so they can&apos;t be taken off.
            </p>
          )}
          <Segmented
            label="Which driver"
            options={[{ value: "pick", label: "Existing driver" }, { value: "new", label: "New driver" }]}
            value={view}
            onValueChange={(next) => {
              setView(next);
              setTried(false);
            }}
          />
          {view === "pick" ? (
            <>
              <div role="group" aria-label="Driver coming in">
                <p className="pb-1 text-sm font-semibold">Driver coming in</p>
                {free.length === 0 && <p className="text-sm text-chalk-soft">Everyone in the database is already entered.</p>}
                <div className="grid grid-cols-2 gap-1">
                  {free.map((d) => (
                    <button key={d.id} type="button" aria-pressed={incoming === d.id} className={choice(incoming === d.id)} onClick={() => setIncoming(d.id)}>
                      {d.firstName} {d.lastName}
                    </button>
                  ))}
                </div>
                <p className="min-h-5 text-sm text-flop">{tried && !incoming ? "Choose a driver." : ""}</p>
              </div>
              <div role="group" aria-label="Team">
                <p className="pb-1 text-sm font-semibold">Team</p>
                <div className="grid grid-cols-2 gap-1">
                  {constructors.map((c) => (
                    <button key={c.id} type="button" aria-pressed={team === c.id} className={choice(team === c.id)} onClick={() => setTeam(c.id)}>
                      {c.name}
                    </button>
                  ))}
                </div>
                <p className="min-h-5 text-sm text-flop">{tried && !team ? "Choose a team." : ""}</p>
              </div>
              <TextField
                label="Car number"
                value={number}
                onValueChange={setNumber}
                inputMode="numeric"
                maxLength={2}
                autoComplete="off"
                error={tried ? numberError : null}
              />
            </>
          ) : (
            <div>
              <TextField label="First name" value={fresh.first} onValueChange={(first) => setFresh((f) => ({ ...f, first }))}
                maxLength={40} autoComplete="off" error={tried && !slug(fresh.first) ? "Enter a first name." : null} />
              <TextField label="Last name" value={fresh.last} onValueChange={(last) => setFresh((f) => ({ ...f, last }))}
                maxLength={40} autoComplete="off" error={tried && !slugId ? "Enter a last name." : null} />
              <TextField label="Three-letter code" value={fresh.code}
                onValueChange={(code) => setFresh((f) => ({ ...f, code: code.toUpperCase().replace(/[^A-Z]/g, "") }))}
                maxLength={3} autoComplete="off" autoCapitalize="characters"
                hint={codeOwner ? `${codeOwner.firstName} ${codeOwner.lastName} also uses ${fresh.code}.` : "As the timing screens show it. Results are matched on it."}
                error={tried && !/^[A-Z]{3}$/.test(fresh.code) ? "Three letters." : null} />
            </div>
          )}
          {/* Last, so replacing stays the main job of this sheet. */}
          {target && view === "pick" && !withResults.includes(target.driverId) && (
            <Button variant="danger" onClick={() => confirm("remove")}>Remove without replacing</Button>
          )}
        </div>
      </Sheet>

      <Confirm
        open={ask === "create"}
        onOpenChange={close}
        title="Create driver?"
        description={`Adds ${fresh.first.trim()} ${fresh.last.trim()} (${fresh.code}) to the database for good. There is no way to delete a driver here.`}
        confirmLabel="Create"
        action={() => addDriver(newId, fresh.code, fresh.first, fresh.last)}
        wording={{ invalid_pick: "That driver already exists, or a field is missing." }}
        done="Driver created"
        onDone={() => {
          setIncoming(newId);
          setFresh({ first: "", last: "", code: "" });
          setView("pick");
          setTried(false);
          setOpen(true);
        }}
      />
      <Confirm
        open={ask === "add"}
        onOpenChange={close}
        title={target ? "Replace driver?" : "Add driver?"}
        description={
          incoming
            ? `${nameOf(incoming)} drives for ${teamName(team)} as number ${number} at the ${weekendName}.${target ? ` ${nameOf(target.driverId)} comes off, and any pick naming them scores 0.` : ""}`
            : ""
        }
        confirmLabel={target ? "Replace" : "Add"}
        danger={Boolean(target)}
        action={swap}
        wording={{
          invalid_pick: target && withResults.includes(target.driverId)
            ? "The outgoing driver already has a result this weekend, so they can't be taken off."
            : "That didn't go through. Check the car number. If the old driver is already off, add the new one with Add a driver.",
          unknown_driver: "That driver isn't in the database. Create them first.",
        }}
        done="Line-up changed"
      />
      <Confirm
        open={ask === "remove"}
        onOpenChange={close}
        title="Remove driver?"
        description={target ? `${nameOf(target.driverId)} comes off the ${weekendName}. Picks naming them stay and score 0.` : ""}
        confirmLabel="Remove"
        danger
        action={() => removeEntry(weekendId, target!.driverId)}
        wording={{ invalid_pick: "They already have a result this weekend, or are already off the line-up." }}
        done="Driver removed"
      />
    </>
  );
}
