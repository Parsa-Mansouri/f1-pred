"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cx } from "@/components/ui/cx";
import { Plate } from "@/components/ui/Plate";
import { lockTarget } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Constructor, Driver, Entry, PickTarget, Slot, VerdictCategory } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { PickLayout } from "./PickLayout";
import { Statement } from "./Statement";
import { TeamGrid } from "./TeamGrid";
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
  locker: string | null;
}

type Kind = PickTarget["type"];
const KINDS: [Kind, string][] = [["driver", "Driver"], ["team", "Team"], ["other", "Other"]];

export function TargetPicker({ weekendId, category, player, otherName, draft, constructors, drivers, entries, locker }: TargetPickerProps) {
  const [stored, setStored] = useStored(draft);
  const saved = parseStored(stored);
  const kind: Kind = saved.kind === "team" || saved.kind === "other" ? saved.kind : "driver";
  const driver = entries.some((e) => e.driverId === saved.driverId) ? drivers.find((d) => d.id === saved.driverId) : undefined;
  const teams = constructors.filter((c) => entries.some((e) => e.constructorId === c.id));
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
    kind === "driver" ? driver?.lastName : kind === "team" ? team?.name : target && "Your own call";
  const edge = kind === "driver" ? teamOfDriver?.colour : kind === "team" ? team?.colour : target ? "var(--color-chalk)" : undefined;
  const rule =
    kind === "driver"
      ? `Points if you both vote that this driver ${past}.`
      : kind === "team"
        ? `Double, but only if both cars ${past}.`
        : `${otherName} judges whether it happened.`;

  return (
    <PickLayout
      lead={
        <>
          <div className="relative flex h-14 flex-col justify-center overflow-hidden pl-4 lg:h-52 lg:justify-end lg:pb-2 lg:pl-5">
            <span aria-hidden className="absolute inset-y-1 left-0 w-1 rounded-full bg-rule lg:w-1.5" style={{ background: edge }} />
            <p className={cx("text-sm lg:text-base", category === "flop" ? "text-flop" : "text-surprise")}>
              Your {category === "flop" ? "big flop" : "good surprise"}
              {kind === "driver" && teamOfDriver && <span className="text-chalk-soft">, {driver?.firstName}, {teamOfDriver.shortName}</span>}
            </p>
            <p className={cx("big truncate text-[1.75rem] lg:mt-2 lg:whitespace-normal lg:wrap-break-word lg:text-6xl", !chosen && "text-chalk-soft")}>
              {chosen || "Nobody yet"}
            </p>
          </div>
          <RadioGroup
            aria-label={`What kind of ${noun}`}
            value={kind}
            onValueChange={(next) => save({ kind: next })}
            className="mt-1.5 grid grid-cols-3 gap-1 lg:mt-4 lg:gap-2"
          >
            {KINDS.map(([value, label]) => (
              <Radio.Root
                key={value}
                value={value}
                className="ease-out-strong flex h-12 min-w-0 cursor-pointer select-none items-center justify-center gap-2 rounded-plate bg-lift-2 transition-[transform,background-color] duration-150 active:scale-95 data-checked:bg-chalk data-checked:text-night lg:h-24 lg:flex-col lg:gap-1"
              >
                <span className="text-sm font-medium lg:order-2 lg:text-base">{label}</span>
                <span className="big tabular text-xl lg:text-4xl">
                  {RULES.verdict[value]}
                  <span className="sr-only"> points</span>
                </span>
              </Radio.Root>
            ))}
          </RadioGroup>
          <p className="min-h-5 pt-1 text-center text-sm text-chalk-soft [font-stretch:92%] lg:pt-3">{rule}</p>
        </>
      }
      lock={
        <LockBar
          player={player}
          label={`Lock ${noun}`}
          ready={Boolean(target)}
          note={chosen ? `${chosen}${locker ? "." : ", not locked yet."}` : "Nothing chosen yet."}
          locker={locker}
          confirmTitle={`Lock your ${noun}?`}
          draft={draft}
          lock={() => lockTarget(weekendId, category, target!)}
          summary={
            kind === "driver" ? (
              <Plate driver={driver} team={teamOfDriver} size="lg" />
            ) : kind === "team" ? (
              <Plate team={team} size="lg" />
            ) : (
              <p className="rounded-plate bg-night p-3 wrap-break-word whitespace-pre-line">{text.trim()}</p>
            )
          }
        />
      }
    >
      {/* At least the height of the drivers, so switching never moves a phone's page. */}
      <div className="min-h-[19.25rem]">
        {kind === "driver" && (
          <DriverGrid
            roomy
            label={`Choose your ${noun}`}
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            onSelect={(driverId) => save({ driverId })}
            selectedIds={driver ? [driver.id] : []}
          />
        )}
        {kind === "team" && (
          <TeamGrid
            label={`Choose your ${noun}`}
            teams={teams}
            drivers={drivers}
            entries={entries}
            value={team?.id ?? null}
            onValueChange={(constructorId) => save({ constructorId })}
          />
        )}
        {kind === "other" && (
          <div className="px-2.5 lg:px-0">
            <Statement
              label={`Your ${noun}`}
              value={text}
              onValueChange={(next) => save({ text: next })}
              placeholder={category === "flop" ? "The pit wall loses a podium on strategy" : "A rookie holds off a champion for ten laps"}
            />
          </div>
        )}
      </div>
    </PickLayout>
  );
}
