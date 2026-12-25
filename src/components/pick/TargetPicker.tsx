"use client";

import { HelmetPic } from "@/components/ui/HelmetPic";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { cx } from "@/components/ui/cx";
import { SPRING } from "@/components/ui/motion";
import { Plate } from "@/components/ui/Plate";
import { carPhoto } from "@/lib/cars/photos";
import { lockTarget } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Constructor, Driver, Entry, PickTarget, Slot, VerdictCategory } from "@/lib/types";
import { DriverGrid } from "./DriverGrid";
import { LockBar } from "./LockBar";
import { StageLayout, type PickHead } from "./PickLayout";
import { addName, Statement } from "./Statement";
import { TeamGrid } from "./TeamGrid";
import { parseStored, useStored } from "./stored";

export interface TargetPickerProps extends PickHead {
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

export function TargetPicker({ weekendId, category, player, otherName, draft, constructors, drivers, entries, locker, ...head }: TargetPickerProps) {
  const [stored, setStored] = useStored(draft);
  const saved = parseStored(stored);
  const kind: Kind = saved.kind === "team" || saved.kind === "other" ? saved.kind : "driver";
  const driver = entries.some((e) => e.driverId === saved.driverId) ? drivers.find((d) => d.id === saved.driverId) : undefined;
  const teams = constructors.filter((c) => entries.some((e) => e.constructorId === c.id));
  const team = teams.find((c) => c.id === saved.constructorId);
  const text = typeof saved.text === "string" ? saved.text : "";
  // Each tab keeps its own choice, so looking at another one loses nothing.
  const save = (patch: Record<string, unknown>) => setStored(JSON.stringify({ ...saved, ...patch }));
  const [said, setSaid] = useState("");

  const target: PickTarget | null =
    kind === "driver"
      ? driver ? { type: "driver", driverId: driver.id } : null
      : kind === "team"
        ? team ? { type: "team", constructorId: team.id } : null
        : text.trim().length >= 3 ? { type: "other", text: text.trim() } : null;

  const flop = category === "flop";
  const noun = flop ? "flop" : "surprise";
  const past = flop ? "flopped" : "surprised";
  const entry = driver && entries.find((e) => e.driverId === driver.id);
  const teamOfDriver = entry && teams.find((c) => c.id === entry.constructorId);
  const chosen =
    kind === "driver" ? driver?.lastName : kind === "team" ? team?.name : target && "Your own call";
  const rule =
    kind === "driver"
      ? `Points if you both vote that this driver ${past}.`
      : kind === "team"
        ? `Double, but only if both cars ${past}.`
        : `${otherName} judges whether it happened.`;
  const paint = flop ? "border-flop" : "border-surprise";

  // The cars in the box: your driver's, or both of your team's.
  const cars =
    kind === "driver"
      ? entry ? [entry] : []
      : team ? entries.filter((e) => e.constructorId === team.id) : [];

  return (
    <MotionConfig reducedMotion="user">
      <StageLayout
        {...head}
        sticky={kind !== "other"}
        label={`Your ${noun}`}
        stage={
          <>
            {kind === "other" ? (
              <Statement
                label={`Your ${noun}`}
                tone={paint}
                value={text}
                onValueChange={(next) => save({ text: next })}
                placeholder={flop ? "The pit wall loses a podium on strategy" : "A rookie holds off a champion for ten laps"}
              />
            ) : (
              <div className="relative flex h-[9rem] min-w-0 flex-col max-lg:[@media(height<42rem)]:h-[6.75rem] lg:h-auto lg:min-h-0 lg:flex-1">
                <span aria-hidden className={cx("absolute inset-x-0 top-0 h-6 border-3 border-b-0 lg:h-[14cqh] lg:border-[max(4px,1.1cqh)] lg:border-b-0", paint)} />
                {cars.length > 0 && (flop ? <Skid /> : <Chevrons />)}
                <div className="relative mt-2 min-h-0 flex-1 lg:mt-[1.5cqh]">
                  {cars.length > 0 && (
                    <motion.div
                      key={cars.map((c) => `${c.constructorId}-${c.carNumber}`).join()}
                      initial={{ x: -48, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={SPRING}
                      className="mx-auto flex h-full max-w-[min(100%,64rem)] justify-center px-[10%] lg:gap-[2cqw] lg:px-[9%]"
                    >
                      {cars.map((c) => {
                        const src = carPhoto("tile", c.constructorId, c.carNumber);
                        return (
                          <span key={c.driverId} className="relative h-full min-w-0 flex-1">
                            {src ? (
                              <Image src={src} alt="" fill unoptimized loading="eager" draggable={false} className="object-contain" />
                            ) : (
                              <span aria-hidden className="absolute inset-x-1/4 inset-y-1/3 rounded-full" style={{ background: teams.find((t) => t.id === c.constructorId)?.colour }} />
                            )}
                          </span>
                        );
                      })}
                    </motion.div>
                  )}
                </div>
                <p className="relative flex min-w-0 items-baseline justify-center gap-2 lg:gap-4">
                  {kind === "driver" && driver && <HelmetPic driverId={driver.id} className="size-8 self-center lg:size-[min(4vw,11cqh)]" />}
                  <span className={cx("big min-w-0 truncate text-2xl lg:text-[min(4vw,11cqh)]", !chosen && "text-chalk-soft")}>{chosen || "Nobody yet"}</span>
                  <span className="shrink-0 text-sm text-chalk-soft lg:text-xl">
                    {kind === "driver" && teamOfDriver
                      ? teamOfDriver.shortName
                      : kind === "team" && team
                        ? cars.map((c) => drivers.find((d) => d.id === c.driverId)?.lastName).join(" and ")
                        : ""}
                  </span>
                </p>
              </div>
            )}
            <RadioGroup
              aria-label={`What kind of ${noun}`}
              value={kind}
              onValueChange={(next) => save({ kind: next })}
              className="mx-auto mt-2 grid w-full max-w-xl shrink-0 grid-cols-3 gap-1 rounded-full bg-lift p-1 lg:mt-[2.5cqh]"
            >
              {KINDS.map(([value, label]) => (
                <Radio.Root
                  key={value}
                  value={value}
                  className="ease-out-strong flex h-11 min-w-0 cursor-pointer select-none items-center justify-center gap-2 rounded-full transition-[transform,background-color] duration-150 hover:bg-lift-2 active:scale-95 data-checked:bg-chalk data-checked:text-night lg:h-[clamp(2.75rem,13cqh,4rem)]"
                >
                  <span className="font-medium">{label}</span>
                  <span className="big tabular text-xl lg:text-3xl">
                    {RULES.verdict[value]}
                    <span className="sr-only"> points</span>
                  </span>
                </Radio.Root>
              ))}
            </RadioGroup>
            <p className="min-h-5 pt-1 text-center text-sm text-chalk-soft [font-stretch:92%] lg:pt-[1cqh] lg:text-base">{rule}</p>
          </>
        }
        lock={
          <LockBar
            onGrid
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
        {kind === "team" ? (
          <TeamGrid
            cars
            label={`Choose your ${noun}`}
            teams={teams}
            drivers={drivers}
            entries={entries}
            value={team?.id ?? null}
            onValueChange={(constructorId) => save({ constructorId })}
          />
        ) : (
          <DriverGrid
            cars
            label={kind === "other" ? "Tap a car to add its driver's name" : `Choose your ${noun}`}
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            onSelect={(driverId) => {
              if (kind === "driver") return save({ driverId });
              const name = drivers.find((d) => d.id === driverId)?.lastName;
              if (!name) return;
              const next = addName(text, name);
              save({ text: next });
              setSaid(next === text ? "No room for another name" : `${name} added`);
            }}
            selectedIds={kind === "driver" && driver ? [driver.id] : []}
          />
        )}
      </StageLayout>
      <p role="status" className="sr-only">{said}</p>
    </MotionConfig>
  );
}

/** A flop locks up and leaves its rubber on the road, sliding in from the left. */
function Skid() {
  return (
    <svg aria-hidden viewBox="0 0 400 100" preserveAspectRatio="none" fill="none" className="absolute top-[35%] left-0 h-2/5 w-[42%] text-black/45">
      {["M0 14C70 14 80 74 190 68", "M0 38C55 40 85 98 200 90"].map((d) => (
        <path key={d} d={d} stroke="currentColor" strokeWidth="9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** A surprise is on the move: gold arrows painted behind it. */
function Chevrons() {
  return (
    <svg aria-hidden viewBox="0 0 120 80" preserveAspectRatio="xMinYMid meet" fill="none" className="absolute top-1/4 left-0 h-1/2 w-1/4 text-surprise">
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${8 + i * 34} 8l26 32-26 32`} stroke="currentColor" strokeWidth="12" opacity={0.3 + i * 0.3} />
      ))}
    </svg>
  );
}
