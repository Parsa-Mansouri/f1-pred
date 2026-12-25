"use client";

import { useState } from "react";
import { lockBold } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Constructor, Driver, Entry, Slot } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { StageLayout, type PickHead } from "./PickLayout";
import { addName, Statement } from "./Statement";
import { parseStored, useStored } from "./stored";

export function BoldPicker({ weekendId, player, otherName, draft, locker, constructors, drivers, entries, ...head }: PickHead & {
  weekendId: number;
  player: Slot;
  otherName: string;
  draft: string;
  locker: string | null;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
}) {
  const [stored, setStored] = useStored(draft);
  const saved = parseStored(stored).text;
  const text = typeof saved === "string" ? saved : "";
  const ready = text.trim().length >= 3;
  const write = (next: string) => setStored(next ? JSON.stringify({ text: next }) : null);
  const [said, setSaid] = useState("");

  return (
    <>
      <StageLayout
        {...head}
        label="Your bold prediction"
        stage={
          <>
            <Statement
              label="Your bold prediction"
              value={text}
              onValueChange={write}
              placeholder="Someone starting outside the top ten finishes on the podium"
            />
            <p className="mt-1.5 flex items-center justify-center gap-3 lg:mt-[2.5cqh]">
              <span className="big tabular shrink-0 text-3xl lg:text-[min(4vw,12cqh)]">+{RULES.bold}</span>
              <span className="min-w-0 text-sm wrap-break-word text-chalk-soft lg:text-lg">
                points if it comes true. {otherName} judges it after the race.
              </span>
            </p>
          </>
        }
        lock={
          <LockBar
            onGrid
            player={player}
            label="Lock prediction"
            ready={ready}
            note={ready ? "Not locked yet." : "Nothing written yet."}
            locker={locker}
            confirmTitle="Lock your prediction?"
            draft={draft}
            lock={() => lockBold(weekendId, text.trim())}
            summary={<p className="rounded-plate bg-night p-3 wrap-break-word whitespace-pre-line">{text.trim()}</p>}
          />
        }
      >
        <DriverGrid
          cars
          label="Tap a car to add its driver's name"
          constructors={constructors}
          drivers={drivers}
          entries={entries}
          onSelect={(id) => {
            const name = drivers.find((d) => d.id === id)?.lastName;
            if (!name) return;
            const next = addName(text, name);
            write(next);
            setSaid(next === text ? "No room for another name" : `${name} added`);
          }}
        />
      </StageLayout>
      <p role="status" className="sr-only">{said}</p>
    </>
  );
}
