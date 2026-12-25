"use client";

import { HelmetPic } from "@/components/ui/HelmetPic";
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
import { CarPic, tint } from "./CarPic";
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

const ROW = "grid min-h-12 items-center gap-x-2 rounded-lg transition-colors duration-150 hover:bg-chalk/5 active:bg-chalk/10 lg:min-h-[max(3.5rem,5.4svh)] lg:gap-x-4";
const MOVING = "grid-cols-[1.5rem_2.75rem_5.25rem_minmax(0,1fr)_1.75rem] sm:grid-cols-[2rem_7.5rem_9rem_minmax(0,1fr)_3rem]";
const STILL = "grid-cols-[1.5rem_2.75rem_minmax(0,1fr)] sm:grid-cols-[2rem_7.5rem_minmax(0,1fr)]";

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
          <span aria-hidden className="flex items-center gap-2"><span className="grid h-9 min-w-0 flex-1 place-items-center rounded-md px-0.5 lg:h-[max(2.75rem,4.4svh)]" style={{ background: tint(c.team.colour) }}><CarPic car={c} /></span><HelmetPic driverId={c.driver.id} className="size-8 max-sm:hidden" /></span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-medium lg:text-lg">{c.driver.lastName}</span>
            <span className="block truncate text-sm text-chalk-soft">{c.team.shortName}</span>
          </span>
          {!off && (
            <>
              <Movement car={c} field={field} />
              <span className={cx("tabular text-right text-sm font-medium lg:text-lg", moved === null || moved === 0 ? "text-chalk-soft" : moved < 0 ? "text-flop" : "text-surprise")}>
                {c.change.kind === "out" ? "Out" : moved === null ? "n/a" : moved === 0 ? "0" : moved > 0 ? `+${moved}` : `\u2212${-moved}`}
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
    <ul className="grid gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
      {teams.map(({ pair, totals }) => (
        <li key={pair[0].team.id} className="min-w-0">
          <a
            id={`row-team-${pair[0].team.id}`}
            href={teamHref(pair[0].team.id)}
            onClick={show(teamHref(pair[0].team.id))}
            className="block h-full rounded-2xl p-4 transition-[transform,filter] duration-150 hover:brightness-95 active:scale-[0.99] lg:p-5"
            style={{ background: tint(pair[0].team.colour) }}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="big min-w-0 truncate text-2xl">{pair[0].team.shortName}</span>
              <span className="tabular shrink-0 text-chalk-soft">
                {totals.points === null ? "Not published" : `${totals.points} ${totals.points === 1 ? "point" : "points"}`}
              </span>
            </span>
            <span className="mt-3 grid grid-cols-2 gap-3">
              {pair.map((c) => (
                <span key={c.driver.id} className="block min-w-0">
                  <CarPic car={c} />
                  <span className="mt-1 block truncate font-medium">{c.driver.lastName}</span>
                  <Movement car={c} field={field} />
                  <span className="block text-sm text-chalk-soft">{movementWords(c)}</span>
                </span>
              ))}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );

  /* ---------- The three cars that matter, on the road ---------- */

  const headliners = [
    winner && { car: winner, label: "Won the " + (session === "race" ? "race" : "sprint"), value: "1st", tone: "" },
    worst && places(worst)! < 0 && { car: worst, label: "Lost the most places", value: `\u2212${-places(worst)!}`, tone: "text-flop" },
    best && places(best)! > 0 && { car: best, label: "Won the most places", value: `+${places(best)}`, tone: "text-surprise" },
  ].flatMap((h) => h || []);

  const stage = !nothing && !off && !unpublished && headliners.length > 0 && (
    <ul
      aria-label={answer}
      className={cx(
        "grid grid-cols-2 items-end gap-x-3 gap-y-6 px-5 pb-8 lg:min-h-[calc(100svh-23rem)] lg:content-center lg:items-end lg:gap-x-[3vw] lg:px-8 lg:pb-8",
        headliners.length === 3 ? "lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]",
      )}
    >
      {headliners.map((h, i) => (
        <li key={h.label} className={cx("min-w-0", i === 0 && "max-lg:col-span-2")}>
          <a href={driverHref(h.car.driver.id)} onClick={show(driverHref(h.car.driver.id))} className="group block rounded-lg">
            <span className={cx("block border-b-4 border-chalk/55 pb-1 lg:pb-3", i === 0 && "max-lg:mx-auto max-lg:max-w-md")}>
              <span className={cx("mx-auto block", i === 0 && "lg:max-w-[min(56rem,66svh)]")}>
              <span className="ease-out-strong block transition-transform duration-300 lg:group-hover:scale-[1.04] motion-reduce:transition-none">
                <CarPic car={h.car} eager />
              </span>
              </span>
            </span>
            <span className={cx("mt-3 flex flex-wrap items-baseline gap-x-3 lg:gap-x-5", i === 0 && "max-lg:justify-center")}>
              <span className={cx("big tabular text-4xl", h.tone, i === 0 ? "lg:text-[clamp(3rem,5.5vw,8rem)]" : "lg:text-[clamp(2.5rem,3.6vw,5.5rem)]")}>{h.value}</span>
              <span className={cx("big min-w-0 wrap-break-word", i === 0 ? "text-3xl lg:text-[clamp(3rem,5.5vw,8rem)]" : "text-xl lg:text-[clamp(1.5rem,2.2vw,3.5rem)]")}>{h.car.driver.lastName}</span>
            </span>
            <span className={cx("block text-sm text-chalk-soft lg:text-lg", i === 0 && "max-lg:text-center")}>{h.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={cx("flex flex-1 flex-col", !nothing && "lg:min-h-[200svh]")}>
      <PageHeader title="Evidence" detail={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{weekendName}{badge}</span>} backHref={base} backLabel={`Back to ${weekendName}`}>
        {!nothing && (stage || sessionSwitch) ? (
          <>
            {sessionSwitch && <div className="max-w-xs px-5 pb-6 lg:px-8 lg:pb-2">{sessionSwitch}</div>}
            {stage}
          </>
        ) : null}
      </PageHeader>
      {nothing ? (
        <EmptyState title={allOff ? "This weekend was cancelled" : "Results aren't in yet"}>
          {allOff ? "There's no evidence to go through." : "Qualifying and race numbers show up here after each session."}
        </EmptyState>
      ) : (
        <div className="px-5 py-8 lg:px-8 lg:py-16">
          <div className="lg:flex lg:flex-wrap lg:items-end lg:justify-between lg:gap-6">
            <div>
              <h2 className="big text-2xl lg:text-4xl">
                {off ? "How qualifying went" : tab === "teams" ? "Team by team" : sort === "finish" ? "Finishing order" : sort === "lost" ? "Who lost most" : "Who gained most"}
              </h2>
              <p className="mt-2 max-w-[60ch] text-chalk-soft empty:hidden lg:text-lg">
                {off
                  ? OFF[session]
                  : unpublished
                    ? `${SESSION_LABEL[session]} results: not published yet.`
                    : tab === "teams"
                      ? "Worst first: both cars out, then most places lost."
                      : ""}
              </p>
            </div>
            {!off && (
              <div className="mt-4 flex flex-col gap-2 lg:mt-0 lg:flex-row lg:gap-4">
                <div className="lg:w-64">
                  <Segmented
                    label="Evidence by"
                    options={[{ value: "drivers", label: "Drivers" }, { value: "teams", label: "Teams" }]}
                    value={tab}
                    onValueChange={(value) => replace({ tab: value === "drivers" ? null : value })}
                  />
                </div>
                {tab === "drivers" && (
                  <div className="lg:w-[26rem]">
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
            )}
          </div>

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
                <span className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-chalk" />Finished, no change</span>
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
    </div>
  );
}
