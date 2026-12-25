"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState, type MouseEvent, type ReactNode } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/EmptyState";
import { MAIN_LINK } from "@/components/ui/links";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { SESSION_LABEL } from "@/lib/labels";
import type { Driver, EvidenceRow, SessionKind } from "@/lib/types";
import { DetailPanel } from "./DetailPanel";
import { DriverDetail } from "./DriverDetail";
import { byFinish, positionWords, teamCars, teamTotals, type Car, type MainSession, type TeamTotals } from "./facts";
import { along, fieldOf, Movement, movementWords } from "./Movement";
import { CarsTable, TeamSummary } from "./TeamDetail";

export interface EvidenceViewProps {
  weekendName: string;
  base: string;
  drivers: Driver[];
  cars: Partial<Record<MainSession, Car[]>>;
  evidence: Partial<Record<SessionKind, EvidenceRow[]>>;
  /** Sessions that have results. */
  published: SessionKind[];
  cancelled: SessionKind[];
  /** The way on to the verdict: to give it, or to read it. */
  verdictLabel: string;
  badge: ReactNode;
}

type Sort = "finish" | "lost" | "won";

const places = (car: Car) => (car.change.kind === "moved" ? car.change.places : null);

/** Keeps the choice in the address, so a view can be shared and Back works. */
function hrefWith(params: URLSearchParams, changes: Record<string, string | null>, base: string) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  const query = next.toString();
  return `${base}/evidence${query ? `?${query}` : ""}`;
}

/** How many panel views sit on top of the list in this tab's history. */
const depth = (): number => window.history.state?.p22Depth ?? 0;

const OFF: Record<MainSession, string> = { race: "The race was cancelled.", sprint: "The sprint was cancelled." };

const modified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0;

const ROW = "grid min-h-11 items-center gap-x-2 rounded-lg transition-colors duration-150 hover:bg-white/5 active:bg-white/10 lg:gap-x-4";
const MOVING = "grid-cols-[1.75rem_0.25rem_6.5rem_minmax(0,1fr)_2.25rem] sm:grid-cols-[2rem_0.3rem_9rem_minmax(0,1fr)_3rem]";
const STILL = "grid-cols-[1.75rem_0.25rem_minmax(0,1fr)] sm:grid-cols-[2rem_0.3rem_minmax(0,1fr)]";

/** The scale above a column of tracks: front of the field on the left. */
function Axis({ field, className }: { field: number; className?: string }) {
  return (
    <div aria-hidden className={cx("tabular gap-x-2 text-sm text-chalk-soft lg:gap-x-4", MOVING, className)}>
      <span className="col-span-3" />
      <span className="relative mx-1.5 h-5">
        {[1, Math.round(field / 2), field].map((p) => (
          <span key={p} className="absolute -translate-x-1/2" style={{ left: along(p, field) }}>{p}</span>
        ))}
      </span>
    </div>
  );
}

export function EvidenceView({ weekendName, base, drivers, cars, evidence, published, cancelled, verdictLabel, badge }: EvidenceViewProps) {
  const params = useSearchParams();
  // Without a race the sprint is the better place to start.
  const fallback: MainSession = cancelled.includes("race") && published.includes("sprint") ? "sprint" : "race";
  const asked = params.get("session");
  const session: MainSession = asked === "race" || (asked === "sprint" && cars.sprint) ? asked : fallback;
  /** This session never ran, so only qualifying has anything to say. */
  const off = cancelled.includes(session);
  const list = cars[session] ?? [];
  const field = fieldOf(list);
  const tab = params.get("tab") === "teams" ? "teams" : "drivers";
  const sort = (["lost", "won"].includes(params.get("sort") ?? "") ? params.get("sort") : "finish") as Sort;

  const wanted = params.get("driver") ? `driver:${params.get("driver")}` : params.get("team") ? `team:${params.get("team")}` : null;
  // Kept after closing so the panel doesn't empty itself while it slides away.
  const [shown, setShown] = useState(wanted);
  if (wanted && wanted !== shown) setShown(wanted);
  const [kind, id] = shown?.split(":") ?? [];
  const car = kind === "driver" ? list.find((c) => c.driver.id === id) : undefined;
  const team = kind === "team" ? teamCars(list, id) : [];

  // Next keeps this page alive when you leave it; the panel shouldn't be.
  const [here, setHere] = useState(true);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs when the kept page is shown again
    setHere(true);
    return () => setHere(false);
  }, []);
  const open = here && wanted !== null && (car !== undefined || team.length > 0);

  const replace = (changes: Record<string, string | null>) =>
    window.history.replaceState({ p22Depth: depth() }, "", hrefWith(params, changes, base));

  function show(href: string) {
    return (e: MouseEvent) => {
      if (modified(e)) return;
      e.preventDefault();
      window.history.pushState({ p22Depth: depth() + 1 }, "", href);
    };
  }

  function close() {
    if (depth() > 0) window.history.go(-depth());
    else replace({ driver: null, team: null });
  }

  const driverHref = (driver: string) => hrefWith(params, { driver, team: null }, base);
  const teamHref = (teamId: string) => hrefWith(params, { team: teamId, driver: null }, base);
  const textLink = (href: string, label: string) => (
    <a href={href} onClick={show(href)} className="inline-flex min-h-11 items-center underline decoration-current/40 underline-offset-4 hover:decoration-current">
      {label}
    </a>
  );

  const sessionSwitch = cars.sprint && (
    <Segmented
      label="Session"
      options={[{ value: "race", label: "Race" }, { value: "sprint", label: "Sprint" }]}
      value={session}
      onValueChange={(value) => replace({ session: value === fallback ? null : value })}
    />
  );

  const verdictLink = published.includes("race") && (
    <Link
      href={`${base}/verdict`}
      className={cx(MAIN_LINK, "w-full")}
    >
      {verdictLabel}
    </Link>
  );

  const rows = (s: SessionKind) => evidence[s]?.find((r) => r.driverId === car?.driver.id);
  const mate = car && list.find((c) => c.team.id === car.team.id && c.driver.id !== car.driver.id);
  const count = (c: Car, key: "incidents" | "pits") => {
    const row = evidence[session]?.find((r) => r.driverId === c.driver.id);
    return row ? row[key].length : "Not published";
  };

  const nothing = published.length === 0;
  const allOff = nothing && cancelled.includes("race") && cancelled.includes("qualifying");
  const unpublished = !published.includes(session);
  const quali = session === "race";

  /* ---------- The finishing order ---------- */

  const row = (c: Car) => {
    const finish = c.result?.position;
    const moved = places(c);
    return (
      <li key={c.driver.id} className="break-inside-avoid">
        <a
          id={`row-driver-${c.driver.id}`}
          href={driverHref(c.driver.id)}
          onClick={show(driverHref(c.driver.id))}
          aria-label={`${c.driver.firstName} ${c.driver.lastName}, ${c.team.name}. ${quali ? `Qualified ${positionWords(c.quali, "qualifying")}. ` : ""}${off ? "" : movementWords(c)}`}
          className={cx(ROW, off ? STILL : MOVING)}
        >
          <span className="big tabular text-right text-xl lg:text-2xl">{(off ? c.quali?.position : finish) ?? <span className="text-chalk-soft">-</span>}</span>
          <span aria-hidden className="h-7 rounded-full" style={{ background: c.team.colour }} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-medium lg:text-lg">{c.driver.lastName}</span>
            <span className="block truncate text-sm text-chalk-soft">{c.driver.code}</span>
          </span>
          {!off && (
            <>
              <Movement car={c} field={field} />
              <span className={cx("tabular text-right text-sm font-medium", moved === null || moved === 0 ? "text-chalk-soft" : moved < 0 ? "text-flop" : "text-surprise")}>
                {c.change.kind === "out" ? "Out" : moved === null ? "n/a" : moved === 0 ? "0" : moved > 0 ? `+${moved}` : moved}
              </span>
            </>
          )}
        </a>
      </li>
    );
  };

  const sorted = [...list].sort((a, b) => {
    if (sort === "finish") return byFinish(a, b);
    const x = places(a);
    const y = places(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null) || byFinish(a, b);
    return (sort === "lost" ? x - y : y - x) || byFinish(a, b);
  });
  const numbered = sort === "finish" ? sorted : sorted.filter((c) => c.change.kind === "moved");
  const others = sort === "finish" ? [] : sorted.filter((c) => c.change.kind !== "moved");
  // Looking for a flop, a car that went out matters more than one that gained, so it comes straight after the losses.
  const split = sort === "lost" ? numbered.findIndex((c) => places(c)! >= 0) : -1;
  const before = split < 0 ? numbered : numbered.slice(0, split);
  const after = split < 0 ? [] : numbered.slice(split);
  const heading = (text: string) => <li key={text} className="break-inside-avoid break-after-avoid pt-6 pb-2 text-chalk-soft">{text}</li>;
  const order = off
    ? [...list].sort((a, b) => (a.quali?.position ?? 99) - (b.quali?.position ?? 99) || byFinish(a, b)).map(row)
    : [
        ...before.map(row),
        ...(others.length ? [heading(others.some((c) => c.change.kind === "out") ? "Out or not classified" : "Places not published"), ...others.map(row)] : []),
        ...(after.length ? [heading("Held or won places"), ...after.map(row)] : []),
      ];

  const winner = list.find((c) => c.result?.position === 1);
  const moves = list.filter((c) => places(c) !== null).sort((a, b) => places(a)! - places(b)!);
  const worst = moves[0];
  const best = moves.at(-1);
  const answer = [
    winner && `${winner.driver.lastName} won.`,
    worst && places(worst)! < 0 && `${worst.driver.lastName} lost the most places (${-places(worst)!}).`,
    best && places(best)! > 0 && `${best.driver.lastName} won the most (${places(best)}).`,
  ].filter(Boolean).join(" ");

  /* ---------- Teams ---------- */

  const weight = (t: TeamTotals) => t.places ?? (t.points === null ? 99 : -99);
  const teams = [...new Set(list.map((c) => c.team.id))]
    .map((teamId) => teamCars(list, teamId))
    .map((pair) => ({ pair, totals: teamTotals(pair) }))
    // Both cars out is the worst a team can do. No result at all sorts last.
    .sort((a, b) => weight(a.totals) - weight(b.totals) || a.pair[0].team.name.localeCompare(b.pair[0].team.name, "en"));

  const teamGrid = (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 2xl:grid-cols-4">
      {teams.map(({ pair, totals }) => (
        <li key={pair[0].team.id} className="min-w-0">
          <a
            id={`row-team-${pair[0].team.id}`}
            href={teamHref(pair[0].team.id)}
            onClick={show(teamHref(pair[0].team.id))}
            className="block h-full rounded-2xl bg-lift p-4 transition-[transform,filter] duration-150 hover:brightness-115 active:scale-[0.99] lg:p-5"
          >
            <span aria-hidden className="block h-1.5 w-12 rounded-full" style={{ background: pair[0].team.colour }} />
            <span className="mt-3 flex items-baseline justify-between gap-3">
              <span className="big min-w-0 truncate text-xl">{pair[0].team.shortName}</span>
              <span className="tabular shrink-0 text-chalk-soft">
                {totals.points === null ? "Not published" : `${totals.points} ${totals.points === 1 ? "point" : "points"}`}
              </span>
            </span>
            {pair.map((c) => (
              <span key={c.driver.id} className="mt-3 block">
                <span className="block text-sm">{c.driver.lastName}</span>
                <Movement car={c} field={field} />
                <span className="block text-sm text-chalk-soft">{movementWords(c)}</span>
              </span>
            ))}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <PageHeader title="Evidence" detail={weekendName} backHref={base} backLabel={`Back to ${weekendName}`} aside={badge} />
      {nothing ? (
        <EmptyState title={allOff ? "This weekend was cancelled" : "Results aren't in yet"}>
          {allOff ? "There's no evidence to go through." : "Qualifying and race numbers show up here after each session."}
        </EmptyState>
      ) : (
        <div className="px-5 pb-8 lg:px-8 lg:pb-16">
          <div className={cx("grid gap-2 empty:hidden lg:flex lg:items-center lg:gap-4 [&>*]:lg:w-64", cars.sprint && !off && "grid-cols-2")}>
            {sessionSwitch}
            {!off && (
              <Segmented
                label="Evidence by"
                options={[{ value: "drivers", label: "Drivers" }, { value: "teams", label: "Teams" }]}
                value={tab}
                onValueChange={(value) => replace({ tab: value === "drivers" ? null : value })}
              />
            )}
            {!off && tab === "drivers" && (
              <div className="col-span-full lg:ml-auto lg:w-[26rem]!">
                <Segmented
                  label="Sort by"
                  options={[
                    { value: "finish", label: "Finish" },
                    { value: "lost", label: "Biggest loss" },
                    { value: "won", label: "Biggest gain" },
                  ]}
                  value={sort}
                  onValueChange={(value) => replace({ sort: value === "finish" ? null : value })}
                />
              </div>
            )}
          </div>

          <h2 className="big mt-8 text-2xl lg:mt-12 lg:text-4xl">
            {off ? "How qualifying went" : tab === "teams" ? "Team by team" : sort === "finish" ? "Finishing order" : sort === "lost" ? "Who lost most" : "Who gained most"}
          </h2>
          <p className="mt-2 max-w-[60ch] text-chalk-soft lg:text-lg">
            {off
              ? OFF[session]
              : unpublished
                ? `${SESSION_LABEL[session]} results: not published yet.`
                : tab === "teams"
                  ? "Worst first: both cars out, then most places lost."
                  : answer}
          </p>

          {off ? (
            quali && published.includes("qualifying") && <ul className="mt-6 lg:columns-2 lg:gap-16">{order}</ul>
          ) : tab === "teams" ? (
            <div className="mt-6">{teamGrid}</div>
          ) : (
            <>
              <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-chalk-soft">
                <span className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full border-2 border-chalk-soft" />Started</span>
                <span className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-flop" />Finished, lost places</span>
                <span className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-surprise" />Finished, won places</span>
              </p>
              <div className="mt-3 xl:grid xl:grid-cols-2 xl:gap-16">
                <Axis field={field} className="grid" />
                <Axis field={field} className="hidden xl:grid" />
              </div>
              <ul className="xl:columns-2 xl:gap-16">{order}</ul>
            </>
          )}
        </div>
      )}
      {verdictLink && <BottomBar>{verdictLink}</BottomBar>}

      <DetailPanel open={open} onClose={close} title={car ? car.driver.lastName : (team[0]?.team.shortName ?? "")} footer={verdictLink}>
        {sessionSwitch && <div className="pb-4">{sessionSwitch}</div>}
        {car ? (
          <DriverDetail
            key={`${car.driver.id}-${session}`}
            car={car}
            field={field}
            mate={mate}
            session={session}
            cancelled={off}
            drivers={drivers}
            evidence={rows(session)}
            quali={rows("qualifying")}
            onDriver={mate && textLink(driverHref(mate.driver.id), `Open ${mate.driver.lastName}`)}
            onTeam={textLink(teamHref(car.team.id), "Compare both cars")}
          />
        ) : team.length > 0 ? (
          <div className="flex flex-col gap-4 pb-4">
            {off ? <p className="font-medium">{OFF[session]}</p> : <TeamSummary cars={team} />}
            <CarsTable
              cars={team}
              session={session}
              cancelled={off}
              heading={(c) => textLink(driverHref(c.driver.id), c.driver.lastName)}
              extra={off ? [] : [
                { label: "Race control messages", cell: (c) => count(c, "incidents") },
                { label: "Pit stops", cell: (c) => count(c, "pits") },
              ]}
            />
          </div>
        ) : null}
      </DetailPanel>
    </>
  );
}
