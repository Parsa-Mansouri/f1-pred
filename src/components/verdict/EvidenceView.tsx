"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Tabs } from "@/components/ui/Tabs";
import { SESSION_LABEL } from "@/lib/labels";
import type { Driver, EvidenceRow, SessionKind } from "@/lib/types";
import { ChangeChip } from "./ChangeChip";
import { DriverDetail } from "./DriverDetail";
import { byFinish, positionWords, teamCars, teamTotals, type Car, type MainSession, type TeamTotals } from "./facts";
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
  badge: ReactNode;
}

type Sort = "lost" | "won" | "finish";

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

const OFF: Record<MainSession, string> = { race: "The race was cancelled.", sprint: "The sprint was cancelled." };

const modified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0;

export function EvidenceView({ weekendName, base, drivers, cars, evidence, published, cancelled, badge }: EvidenceViewProps) {
  const params = useSearchParams();
  // Without a race the sprint is the better place to start.
  const fallback: MainSession = cancelled.includes("race") && published.includes("sprint") ? "sprint" : "race";
  const asked = params.get("session");
  const session: MainSession = asked === "race" || (asked === "sprint" && cars.sprint) ? asked : fallback;
  /** This session never ran, so only qualifying has anything to say. */
  const off = cancelled.includes(session);
  const list = cars[session] ?? [];
  const tab = params.get("tab") === "teams" ? "teams" : "drivers";
  const sort = (["won", "finish"].includes(params.get("sort") ?? "") ? params.get("sort") : "lost") as Sort;
  const car = list.find((c) => c.driver.id === params.get("driver"));
  const team = car ? [] : teamCars(list, params.get("team") ?? "");
  const detail = car ? `driver:${car.driver.id}` : team.length ? `team:${team[0].team.id}` : null;

  // How many detail views were pushed from here, so the header's back can unwind them.
  const [depth, setDepth] = useState(0);
  const scroll = useRef(0);
  const previous = useRef(detail);
  const top = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = detail;
    if (was === detail) return;
    if (detail) {
      window.scrollTo(0, 0);
      top.current?.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, scroll.current);
      document.getElementById(`row-${was?.replace(":", "-")}`)?.focus({ preventScroll: true });
    }
  }, [detail]);

  const replace = (changes: Record<string, string | null>) =>
    window.history.replaceState(null, "", hrefWith(params, changes, base));

  function open(href: string) {
    return (e: MouseEvent) => {
      if (modified(e)) return;
      e.preventDefault();
      if (!detail) scroll.current = window.scrollY;
      setDepth((d) => d + 1);
      window.history.pushState(null, "", href);
    };
  }

  const driverHref = (id: string) => hrefWith(params, { driver: id, team: null }, base);
  const teamHref = (id: string) => hrefWith(params, { team: id, driver: null }, base);
  const textLink = (href: string, label: string) => (
    <a href={href} onClick={open(href)} className="inline-flex min-h-11 items-center text-sm font-bold underline">
      {label}
    </a>
  );

  const header = (title: string) => (
    <div
      onClickCapture={(e) => {
        if (!detail || depth === 0 || modified(e) || !(e.target as HTMLElement).closest("a")) return;
        e.preventDefault();
        setDepth(depth - 1);
        window.history.back();
      }}
    >
      <PageHeader
        title={title}
        backHref={detail ? hrefWith(params, { driver: null, team: null }, base) : base}
        backLabel={detail ? "Back to the evidence" : `Back to ${weekendName}`}
        aside={badge}
      />
    </div>
  );

  const sessionSwitch = cars.sprint && (
    <div className="px-4 pb-3">
      <Segmented
        label="Session"
        options={[{ value: "race", label: "Race" }, { value: "sprint", label: "Sprint" }]}
        value={session}
        onValueChange={(value) => replace({ session: value === fallback ? null : value })}
      />
    </div>
  );

  const bar = published.includes("race") && (
    <BottomBar>
      <Link
        href={`${base}/verdict`}
        className="rounded-plate inline-flex min-h-12 items-center justify-center bg-chalk px-5 font-bold text-night transition-transform duration-100 active:scale-[0.97]"
      >
        Give your verdict
      </Link>
    </BottomBar>
  );

  const rows = (id: string) => evidence[id as SessionKind]?.find((r) => r.driverId === car?.driver.id);

  if (car) {
    const mate = list.find((c) => c.team.id === car.team.id && c.driver.id !== car.driver.id);
    return (
      <>
        {header(car.driver.lastName)}
        <div ref={top} tabIndex={-1} className="shadow-none! outline-none!">
          {sessionSwitch}
          <DriverDetail
            key={`${car.driver.id}-${session}`}
            car={car}
            mate={mate}
            session={session}
            cancelled={off}
            drivers={drivers}
            evidence={rows(session)}
            quali={rows("qualifying")}
            onDriver={mate && textLink(driverHref(mate.driver.id), `Open ${mate.driver.lastName}`)}
            onTeam={textLink(teamHref(car.team.id), "Compare both cars")}
          />
        </div>
        {bar}
      </>
    );
  }

  if (team.length) {
    const count = (c: Car, key: "incidents" | "pits") => {
      const row = evidence[session]?.find((r) => r.driverId === c.driver.id);
      return row ? row[key].length : "Not published";
    };
    return (
      <>
        {header(team[0].team.shortName)}
        <div ref={top} tabIndex={-1} className="shadow-none! outline-none!">
          {sessionSwitch}
          <div className="flex flex-col gap-3 px-4 pb-6">
            {off ? <p className="font-semibold">{OFF[session]}</p> : <TeamSummary cars={team} />}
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
        </div>
        {bar}
      </>
    );
  }

  const nothing = published.length === 0;
  const allOff = nothing && cancelled.includes("race") && cancelled.includes("qualifying");
  const unpublished = !published.includes(session);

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

  const quali = session === "race";
  const columns = off
    ? "grid-cols-[minmax(0,1fr)_4.25rem]"
    : quali
      ? "grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem_4.25rem]"
      : "grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_4.25rem]";
  const number = (value: number | null | undefined, missing = "Not published") =>
    value ? (
      <span className="display text-center text-2xl">{value}</span>
    ) : (
      <span className="text-center text-[0.625rem] leading-tight text-chalk-soft">{missing}</span>
    );

  const row = (c: Car) => (
    <li key={c.driver.id}>
      <a
        id={`row-driver-${c.driver.id}`}
        href={driverHref(c.driver.id)}
        onClick={open(driverHref(c.driver.id))}
        aria-label={`${c.driver.firstName} ${c.driver.lastName}, ${c.team.name}. ${quali ? `Qualified ${positionWords(c.quali, "qualifying")}${off ? "" : ", "}` : ""}${off ? "" : `grid ${c.result?.grid ?? "not published"}, finished ${positionWords(c.result, session)}${c.change.kind === "moved" ? `, ${c.change.places === 0 ? "held position" : `${c.change.places > 0 ? "won" : "lost"} ${Math.abs(c.change.places)}`}` : ""}`}`}
        className={`grid min-h-12 items-center gap-1 border-b border-rule bg-lift pr-2 transition-transform duration-100 active:scale-[0.99] ${columns}`}
      >
        <span className="flex min-w-0 items-center gap-2 self-stretch">
          <span className="w-1.5 shrink-0 self-stretch" style={{ background: c.team.colour }} />
          <span className="display shrink-0 text-xl">{c.driver.code}</span>
          <span className="truncate text-xs text-chalk-soft">{c.driver.lastName}</span>
        </span>
        {quali && number(c.quali?.position, c.quali ? "No time" : "Not published")}
        {!off && (
          <>
            {number(c.result?.grid)}
            {number(c.result?.position, c.result ? (c.change.kind === "out" ? "Out" : "Not classed") : "Not published")}
            <span className="flex min-w-0 justify-center">
              <ChangeChip change={c.change} />
            </span>
          </>
        )}
      </a>
    </li>
  );

  const head = (
    <div aria-hidden className={`grid gap-1 pr-2 pb-1 text-center text-xs text-chalk-soft ${columns}`}>
      <span className="pl-3.5 text-left">Driver</span>
      {quali && <span>Quali</span>}
      {!off && (
        <>
          <span>Grid</span>
          <span>Finish</span>
          <span>Places</span>
        </>
      )}
    </div>
  );

  const weight = (t: TeamTotals) => t.places ?? (t.points === null ? 99 : -99);
  const teams = [...new Set(list.map((c) => c.team.id))]
    .map((id) => teamCars(list, id))
    .map((pair) => ({ pair, totals: teamTotals(pair) }))
    // Both cars out is the worst a team can do. No result at all sorts last.
    .sort((a, b) => weight(a.totals) - weight(b.totals) || a.pair[0].team.name.localeCompare(b.pair[0].team.name, "en"));

  return (
    <>
      {header("Evidence")}
      {nothing ? (
        <EmptyState title={allOff ? "This weekend was cancelled" : "Results aren't in yet"}>
          {allOff ? "There's no evidence to go through." : "Qualifying and race numbers show up here after each session."}
        </EmptyState>
      ) : off ? (
        <>
          {sessionSwitch}
          <p className="px-4 pb-3 font-semibold">
            {OFF[session]}
            {quali && published.includes("qualifying") && " This is how qualifying went."}
          </p>
          {quali && published.includes("qualifying") && (
            <div className="px-4 pb-4">
              {head}
              <ul>{[...list].sort(byFinish).map(row)}</ul>
            </div>
          )}
        </>
      ) : (
        <>
          {sessionSwitch}
          {unpublished && (
            <p className="px-4 pb-2 text-sm font-semibold">{SESSION_LABEL[session]} results: not published yet.</p>
          )}
          <div className="px-4 pb-4">
            <Tabs
              label="Evidence by"
              value={tab}
              onValueChange={(value) => replace({ tab: value === "drivers" ? null : value })}
              tabs={[
                {
                  value: "drivers",
                  label: "Drivers",
                  content: (
                    <>
                      <div className="pb-3">
                        <Segmented
                          label="Sort by"
                          options={[
                            { value: "lost", label: "Biggest loss" },
                            { value: "won", label: "Biggest gain" },
                            { value: "finish", label: "Finish" },
                          ]}
                          value={sort}
                          onValueChange={(value) => replace({ sort: value === "lost" ? null : value })}
                        />
                      </div>
                      {head}
                      <ul>{before.map(row)}</ul>
                      {others.length > 0 && (
                        <>
                          <h2 className="pt-4 pb-1 text-sm font-bold">
                            {others.some((c) => c.change.kind === "out") ? "Out or not classified" : "Places not published"}
                          </h2>
                          <ul>{others.map(row)}</ul>
                        </>
                      )}
                      {after.length > 0 && (
                        <>
                          <h2 className="pt-4 pb-1 text-sm font-bold">Held or won places</h2>
                          <ul>{after.map(row)}</ul>
                        </>
                      )}
                    </>
                  ),
                },
                {
                  value: "teams",
                  label: "Teams",
                  content: (
                    <>
                      <p className="pb-2 text-sm text-chalk-soft">Worst first: both cars out, then most places lost.</p>
                      <ul className="flex flex-col gap-1.5">
                        {teams.map(({ pair, totals }) => (
                          <li key={pair[0].team.id}>
                            <a
                              id={`row-team-${pair[0].team.id}`}
                              href={teamHref(pair[0].team.id)}
                              onClick={open(teamHref(pair[0].team.id))}
                              className="flex min-h-16 items-stretch gap-2 bg-lift pr-3 shadow-[inset_0_0_0_1px_var(--color-rule)] transition-transform duration-100 active:scale-[0.99]"
                            >
                              <span aria-hidden className="w-1.5 shrink-0" style={{ background: pair[0].team.colour }} />
                              <span className="min-w-0 flex-1 py-2">
                                <span className="block truncate font-bold">{pair[0].team.shortName}</span>
                                <span className="flex flex-wrap gap-1 pt-1">
                                  {pair.map((c) => (
                                    <ChangeChip key={c.driver.id} change={c.change} prefix={c.driver.code} />
                                  ))}
                                </span>
                              </span>
                              <span className="shrink-0 self-center text-right">
                                {totals.points === null ? (
                                  <span className="text-xs text-chalk-soft">Not published</span>
                                ) : (
                                  <>
                                    <span className="display block text-3xl">{totals.points}</span>
                                    <span className="block text-xs text-chalk-soft">points</span>
                                  </>
                                )}
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  ),
                },
              ]}
            />
          </div>
        </>
      )}
      {bar}
    </>
  );
}
