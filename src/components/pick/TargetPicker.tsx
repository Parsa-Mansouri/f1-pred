"use client";

import { cx } from "@/components/ui/cx";
import { Plate } from "@/components/ui/Plate";
import { Segmented } from "@/components/ui/Segmented";
import { TextArea } from "@/components/ui/TextArea";
import { lockTarget } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Constructor, Driver, Entry, PickTarget, Slot, VerdictCategory } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { parseStored, useStored } from "./stored";

export interface TargetPickerProps {
  weekendId: number;
  category: VerdictCategory;
  player: Slot;
  otherName: string;
  draft: string;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  otherNote: string;
}

type Kind = PickTarget["type"];

export function TargetPicker({ weekendId, category, player, otherName, draft, constructors, drivers, entries, otherNote }: TargetPickerProps) {
  const [stored, setStored] = useStored(draft);
  const saved = parseStored(stored);
  const kind: Kind = saved.kind === "team" || saved.kind === "other" ? saved.kind : "driver";
  const driver = entries.some((e) => e.driverId === saved.driverId) ? drivers.find((d) => d.id === saved.driverId) : undefined;
  const teams = constructors
    .filter((c) => entries.some((e) => e.constructorId === c.id))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  const team = teams.find((c) => c.id === saved.constructorId);
  const text = typeof saved.text === "string" ? saved.text : "";
  // Each tab keeps its own choice, so looking at another one loses nothing.
  const save = (patch: Record<string, unknown>) => setStored(JSON.stringify({ ...saved, ...patch }));

  const target: PickTarget | null =
    kind === "driver"
      ? driver ? { type: "driver", driverId: driver.id } : null
      : kind === "team"
        ? team ? { type: "team", constructorId: team.id } : null
        : text.trim().length >= 3 ? { type: "other", text: text.trim() } : null;

  const noun = category === "flop" ? "flop" : "surprise";
  const past = category === "flop" ? "flopped" : "surprised";
  const teamOfDriver = driver && teams.find((c) => c.id === entries.find((e) => e.driverId === driver.id)?.constructorId);
  const chosen =
    kind === "driver" ? driver && `${driver.firstName} ${driver.lastName}` : kind === "team" ? team?.name : target && "Your own call";

  return (
    <>
      <div className="px-4">
        <Segmented
          label={`What kind of ${noun}`}
          value={kind}
          onValueChange={(next) => save({ kind: next })}
          options={[
            { value: "driver", label: "Driver" },
            { value: "team", label: "Team" },
            { value: "other", label: "Other" },
          ]}
        />
        <p className="flex min-h-9 items-center text-[0.8125rem] leading-4">
          {kind === "driver" && `${RULES.verdict.driver} points if you both vote this driver ${past}.`}
          {kind === "team" && `${RULES.verdict.team} points, double. Only counts if both cars ${past}.`}
          {kind === "other" && `${RULES.verdict.other} points. ${otherName} judges whether it happened.`}
        </p>

        {/* One height for all three, so switching never moves the page. */}
        <div className="h-[19.25rem]">
          {kind === "driver" && (
            <DriverGrid
              label={`Choose your ${noun}`}
              constructors={constructors}
              drivers={drivers}
              entries={entries}
              onSelect={(driverId) => save({ driverId })}
              selectedIds={driver ? [driver.id] : []}
            />
          )}
          {kind === "team" && (
            <div role="group" aria-label={`Choose your ${noun}`} className="grid grid-cols-2 gap-x-2.5 gap-y-1">
              {teams.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === team?.id}
                  onClick={() => save({ constructorId: c.id })}
                  className={cx(
                    "rounded-plate ease-out-strong flex h-12 min-w-0 select-none items-center gap-2 px-2 text-left text-sm font-semibold leading-tight transition-transform duration-100 active:scale-95",
                    c.id === team?.id ? "bg-ink text-white" : "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-edge)] hover:bg-slot",
                  )}
                >
                  <span aria-hidden className="h-7 w-1.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                  <span className="line-clamp-2 min-w-0">{c.name}</span>
                </button>
              ))}
            </div>
          )}
          {kind === "other" && (
            <TextArea
              label={`Your ${noun}`}
              value={text}
              onValueChange={(next) => save({ text: next })}
              maxLength={280}
              rows={5}
              placeholder={category === "flop" ? "The pit wall loses a podium on strategy" : "A rookie holds off a champion for ten laps"}
              hint="At least 3 characters."
            />
          )}
        </div>
      </div>

      <LockBar
        player={player}
        label={`Lock ${noun}`}
        ready={Boolean(target)}
        note={chosen ? `${chosen}, not locked yet. ${otherNote}` : `Nothing chosen yet. ${otherNote}`}
        confirmTitle={`Lock your ${noun}?`}
        draft={draft}
        lock={() => lockTarget(weekendId, category, target!)}
        summary={
          kind === "driver" ? (
            <Plate driver={driver} team={teamOfDriver} size="lg" />
          ) : kind === "team" ? (
            <Plate team={team} size="lg" />
          ) : (
            <p className="rounded-plate bg-board p-3 wrap-break-word whitespace-pre-line">{text.trim()}</p>
          )
        }
      />
    </>
  );
}
