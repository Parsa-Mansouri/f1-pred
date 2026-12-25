"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { SESSION_LABEL } from "@/lib/labels";
import type { Driver, EvidenceRow } from "@/lib/types";
import { CarPic, tint } from "./CarPic";
import { ChangeChip } from "./ChangeChip";
import { changeWords, lapTime, positionWords, qualiGap, resultGap, type Car, type MainSession } from "./facts";
import { readIncidents, type Incident } from "./incidents";
import { Movement } from "./Movement";
import { RadioClip } from "./RadioClip";
import { StintBar } from "./StintBar";

const MISSING = <p className="text-sm text-chalk-soft">Not published</p>;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pt-8">
      <h3 className="big pb-3 text-lg">{title}</h3>
      {children}
    </div>
  );
}

function IncidentItem({ incident }: { incident: Incident }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="py-2">
      <div className="flex gap-3">
        <p className="tabular w-14 shrink-0 text-sm text-chalk-soft">{incident.lap === null ? "No lap" : `Lap ${incident.lap}`}</p>
        <div className="min-w-0 flex-1 wrap-break-word">
          <p className="font-medium leading-snug">
            {incident.penalty && <span className="mr-1.5 rounded-full bg-chalk px-2 text-sm text-night">Penalty</span>}
            {incident.title}
          </p>
          <p className="text-sm text-chalk-soft">
            {[incident.detail, incident.outcome].filter(Boolean).join(". ")}
          </p>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="min-h-11 text-sm underline decoration-current/40 underline-offset-4"
          >
            {open ? "Hide original wording" : "Original wording"}
          </button>
          {open && (
            <ul className="flex flex-col gap-1 text-sm text-chalk-soft">
              {incident.original.map((m, i) => (
                <li key={i}>
                  {m.lap === null ? "" : `Lap ${m.lap}: `}
                  {m.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

function SessionEvidence({ row, drivers, driverId, stops }: {
  row: EvidenceRow | undefined;
  drivers: Driver[];
  driverId: string;
  /** Qualifying has no pit stop table: every run ends in the pits. */
  stops: boolean;
}) {
  const incidents = row ? readIncidents(row.incidents, drivers, driverId) : [];
  return (
    <>
      <Part title="Incidents and penalties">
        {!row ? MISSING : incidents.length === 0 ? (
          <p className="text-sm text-chalk-soft">None from race control</p>
        ) : (
          <ul>
            {incidents.map((incident) => (
              <IncidentItem key={incident.key} incident={incident} />
            ))}
          </ul>
        )}
      </Part>
      <Part title="Team radio">
        {!row?.radio.length ? MISSING : (
          <ul>
            {row.radio.map((clip, i) => (
              <RadioClip key={clip.url} url={clip.url} label={`Clip ${i + 1}, ${clip.at.slice(11, 16)} UTC`} />
            ))}
          </ul>
        )}
      </Part>
      {stops && (
        <Part title="Pit stops">
          {!row?.pits.length ? MISSING : (
            <table className="tabular w-full text-sm">
              <thead>
                <tr className="text-left text-chalk-soft [&>th]:font-normal">
                  <th className="w-12 py-1">Lap</th>
                  <th className="w-28 py-1">Stationary</th>
                  <th className="py-1">Pit lane</th>
                </tr>
              </thead>
              <tbody>
                {row.pits.map((stop, i) => (
                  <tr key={i}>
                    <td className="py-1.5">{stop.lap}</td>
                    <td className="py-1.5">{stop.stopSeconds === null ? "Not published" : `${stop.stopSeconds.toFixed(1)} s`}</td>
                    <td className="py-1.5">
                      {stop.laneSeconds === null ? "Not published" : (
                        <span className="flex items-center gap-2">
                          <span aria-hidden className="min-w-0 flex-1">
                            {/* The slowest stop fills the line. */}
                            <span className="block h-3 rounded-full bg-chalk" style={{ width: `${(stop.laneSeconds / Math.max(...row.pits.map((p) => p.laneSeconds ?? 0))) * 100}%` }} />
                          </span>
                          <span className="w-12 shrink-0 text-right">{stop.laneSeconds.toFixed(1)} s</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Part>
      )}
      <Part title="Tyres">{row?.stints.length ? <StintBar stints={row.stints} /> : MISSING}</Part>
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const short = value.length <= 3;
  return (
    <div className="min-w-0">
      <dt className="text-sm text-chalk-soft">{label}</dt>
      <dd className={short ? "big tabular text-4xl" : "pt-1 text-sm font-medium leading-tight wrap-break-word"}>{value}</dd>
    </div>
  );
}

export function DriverDetail({ car, field, mate, session, cancelled, drivers, evidence, quali, onDriver, onTeam }: {
  car: Car;
  /** How many places the picture of the race spans. */
  field: number;
  mate: Car | undefined;
  session: MainSession;
  /** The session never ran, so only qualifying is shown. */
  cancelled: boolean;
  drivers: Driver[];
  evidence: EvidenceRow | undefined;
  quali: EvidenceRow | undefined;
  onDriver: ReactNode;
  onTeam: ReactNode;
}) {
  const { result } = car;
  const name = SESSION_LABEL[session];
  const status = !result
    ? "Not published"
    : car.change.kind === "out"
      ? `${car.change.label}${result.laps === null ? "" : ` after ${result.laps} ${result.laps === 1 ? "lap" : "laps"}`}${result.position === null ? "" : `, classified P${result.position}`}`
      : `Finished${result.laps === null ? "" : `, ${result.laps} laps`}`;

  // A different driver or session starts at the top of the panel.
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (top.current?.parentElement) top.current.parentElement.scrollTop = 0;
  }, []);

  return (
    <div ref={top} className="pb-4">
      <div className="rounded-2xl p-4" style={{ background: tint(car.team.colour) }}>
        <CarPic car={car} eager />
        <p className="mt-2 flex items-end justify-between gap-2">
          <span className="min-w-0 wrap-break-word">
            {car.driver.firstName} {car.driver.lastName}, {car.team.name}
          </span>
          {result?.overridden && <Badge kind="overridden" />}
        </p>
      </div>

      <dl className={`mt-4 grid gap-3 ${cancelled ? "" : session === "race" ? "grid-cols-3" : "grid-cols-2"}`}>
        {session === "race" && <Figure label="Qualified" value={positionWords(car.quali, "qualifying")} />}
        {!cancelled && <Figure label="Grid" value={result?.grid ? `P${result.grid}` : "Not published"} />}
        {!cancelled && <Figure label="Finished" value={positionWords(result, session)} />}
      </dl>
      {!cancelled && <Movement car={car} field={field} className="mt-5" />}
      {cancelled ? (
        <p className="pt-3 font-medium">The {name.toLowerCase()} was cancelled.</p>
      ) : (
        <>
          <div className="flex min-h-11 flex-wrap items-center gap-x-3 pt-2">
            <ChangeChip change={car.change} />
            <p className="text-sm">{status}</p>
            {result && <p className="text-sm text-chalk-soft">{result.points} points scored</p>}
          </div>
          <p className="sr-only">{changeWords(car.change)}</p>
        </>
      )}

      <Part title={mate ? `Against ${mate.driver.lastName}` : "Against teammate"}>
        {!mate ? MISSING : (
          <dl className="text-sm">
            {session === "race" && (
              <div className="flex justify-between gap-3 py-0.5">
                <dt className="text-chalk-soft">Qualifying</dt>
                <dd className="tabular text-right">{qualiGap(car, mate)}</dd>
              </div>
            )}
            {!cancelled && (
              <div className="flex justify-between gap-3 py-0.5">
                <dt className="text-chalk-soft">{name}</dt>
                <dd className="tabular text-right">{resultGap(car, mate)}</dd>
              </div>
            )}
          </dl>
        )}
        <div className="flex flex-wrap gap-x-4">
          {onDriver}
          {onTeam}
        </div>
      </Part>

      {!cancelled && (
        <>
          <h2 className="big mt-10 border-t-4 border-chalk pt-4 text-3xl">{name}</h2>
          <SessionEvidence row={evidence} drivers={drivers} driverId={car.driver.id} stops />
        </>
      )}

      {session === "race" && (
        <>
          <h2 className="big mt-10 border-t-4 border-chalk pt-4 text-3xl">Qualifying</h2>
          <Part title="Times">
            {!car.quali?.qualifyingTimes ? MISSING : (
              <dl className="tabular grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => {
                  const t = car.quali?.qualifyingTimes?.[i];
                  return (
                    <div key={i}>
                      <dt className="text-sm text-chalk-soft">Q{i + 1}</dt>
                      <dd className="text-lg font-medium">{t == null ? "No time" : lapTime(t)}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </Part>
          <SessionEvidence row={quali} drivers={drivers} driverId={car.driver.id} stops={false} />
        </>
      )}
    </div>
  );
}
