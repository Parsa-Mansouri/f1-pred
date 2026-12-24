/** Claims one due run, does it, and reports how it went. */
import type { EvidenceRow, ResultsState, SessionKind } from "@/lib/types";
import { DEFAULT_MINUTES, toCalendar, type CalendarWeekend } from "./calendar";
import { findRound, type Jolpica } from "./jolpica";
import { fromJolpica, fromOpenF1, toEvidence, type Entrant, type IngestRow, type Normalized } from "./normalize";
import type { OpenF1 } from "./openf1";

export const SEASON = 2027;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export type Job = "calendar" | "results" | "evidence" | "recheck";
export type FinishStatus = "done" | "retry" | "needs_attention";

export interface ClaimedRun {
  id: number;
  job: Job;
  weekendId: number | null;
  kind: SessionKind | null;
}

export interface SessionContext {
  season: number;
  startsAt: string;
  endsAt: string | null;
  adminStartsAt: string | null;
  cancelled: boolean;
  sessionKey: number | null;
  gridSessionKey: number | null;
  resultsState: ResultsState;
  /** When this weekend's race starts, used to find Jolpica's round. */
  raceStartsAt: string | null;
  entrants: Entrant[];
}

export interface CalendarStatus {
  nextAt: string | null;
  finishedAt: string | null;
  /** A session starts between yesterday and three days from now. */
  raceWeekend: boolean;
}

export interface IngestDb {
  claim(): Promise<ClaimedRun | null>;
  finish(id: number, status: FinishStatus, message: string, next: Date | null): Promise<void>;
  saveResults(weekendId: number, kind: SessionKind, rows: IngestRow[], source: "openf1" | "jolpica", final: boolean): Promise<void>;
  saveEvidence(weekendId: number, kind: SessionKind, rows: EvidenceRow[]): Promise<void>;
  syncCalendar(season: number, weekends: CalendarWeekend[]): Promise<void>;
  loadSession(weekendId: number, kind: SessionKind, now: Date): Promise<SessionContext>;
  calendarStatus(now: Date): Promise<CalendarStatus>;
  recordCalendar(message: string, at: Date, next: Date): Promise<void>;
}

export interface Deps {
  db: IngestDb;
  openf1: OpenF1;
  jolpica: Jolpica;
  now: () => number;
}

export interface Outcome {
  status: FinishStatus;
  message: string;
  next?: Date | null;
}

export function sessionEnd(s: Pick<SessionContext, "startsAt" | "endsAt" | "adminStartsAt">, kind: SessionKind): number {
  const start = Date.parse(s.startsAt);
  let length = s.endsAt ? Date.parse(s.endsAt) - start : 0;
  if (!(length > 0)) length = DEFAULT_MINUTES[kind] * MINUTE;
  return Date.parse(s.adminStartsAt ?? s.startsAt) + length;
}

/** Every 10 minutes until 2h after the session, hourly to 12h, 6-hourly to 72h, then give up. */
export function nextAttempt(now: number, end: number): Date | null {
  const age = now - end;
  if (age >= 72 * HOUR) return null;
  const gap = age < 2 * HOUR ? 10 * MINUTE : age < 12 * HOUR ? HOUR : 6 * HOUR;
  return new Date(now + gap);
}

export function calendarDue(s: CalendarStatus, now: number): boolean {
  if (!s.nextAt || Date.parse(s.nextAt) <= now) return true;
  return s.raceWeekend && (!s.finishedAt || now - Date.parse(s.finishedAt) >= 30 * MINUTE);
}

const reasonOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function syncCalendar(deps: Deps): Promise<"synced" | "failed"> {
  const at = new Date(deps.now());
  try {
    const meetings = await deps.openf1.meetings(SEASON);
    const sessions = await deps.openf1.sessions(SEASON);
    const weekends = toCalendar(meetings, sessions);
    if (!weekends.some((w) => !w.cancelled)) throw new Error("OpenF1 returned no race weekends");
    await deps.db.syncCalendar(SEASON, weekends);
    await deps.db.recordCalendar(`Synced ${weekends.length} weekends`, at, new Date(at.getTime() + 24 * HOUR));
    return "synced";
  } catch (e) {
    await deps.db.recordCalendar(`Calendar sync failed: ${reasonOf(e)}`, at, new Date(at.getTime() + 30 * MINUTE));
    return "failed";
  }
}

/** A source that throws counts the same as one with incomplete data. */
async function attempt(load: () => Promise<Normalized>): Promise<Normalized> {
  try {
    return await load();
  } catch (e) {
    return { ok: false, reason: reasonOf(e), unknownDrivers: [] };
  }
}

function openF1Results(deps: Deps, s: SessionContext, kind: SessionKind): Promise<Normalized> {
  return attempt(async () => {
    if (s.sessionKey === null) return { ok: false, reason: "No OpenF1 session key", unknownDrivers: [] };
    const results = await deps.openf1.sessionResult(s.sessionKey);
    if (results.length === 0) return { ok: false, reason: "No results published yet", unknownDrivers: [] };
    const drivers = await deps.openf1.drivers(s.sessionKey);
    const grid =
      kind === "qualifying" || s.gridSessionKey === null ? [] : await deps.openf1.startingGrid(s.gridSessionKey);
    return fromOpenF1(kind, { results, drivers, grid }, s.entrants);
  });
}

function jolpicaResults(deps: Deps, s: SessionContext, kind: SessionKind): Promise<Normalized> {
  return attempt(async () => {
    const round = s.raceStartsAt ? findRound(await deps.jolpica.races(s.season), s.raceStartsAt) : null;
    if (round === null) return { ok: false, reason: "No Jolpica race on that date", unknownDrivers: [] };
    return fromJolpica(kind, await deps.jolpica.results(s.season, round, kind), s.entrants);
  });
}

function later(deps: Deps, end: number, message: string): Outcome {
  const next = nextAttempt(deps.now(), end);
  return { status: next ? "retry" : "needs_attention", message, next };
}

async function doResults(deps: Deps, run: ClaimedRun, s: SessionContext, kind: SessionKind): Promise<Outcome> {
  const weekend = run.weekendId!;
  const end = sessionEnd(s, kind);
  const save = async (rows: IngestRow[], source: "openf1" | "jolpica", final: boolean): Promise<Outcome> => {
    await deps.db.saveResults(weekend, kind, rows, source, final);
    return { status: "done", message: `Saved ${rows.length} rows from ${source}` };
  };
  const unknown = (r: Normalized) => !r.ok && r.unknownDrivers.length > 0;
  const why = (r: Normalized) => (r.ok ? "" : r.reason);

  if (run.job === "recheck") {
    const second = await jolpicaResults(deps, s, kind);
    if (second.ok) return save(second.rows, "jolpica", true);
    if (unknown(second)) return { status: "needs_attention", message: why(second) };
    let note = `Jolpica: ${second.reason}`;
    // Never turn a final result back into a provisional one.
    if (s.resultsState !== "final") {
      const first = await openF1Results(deps, s, kind);
      if (first.ok) await deps.db.saveResults(weekend, kind, first.rows, "openf1", false);
      else note += `. OpenF1: ${first.reason}`;
    }
    return later(deps, end, note);
  }

  // A requeue after the recheck goes back to the source that made the result final.
  if (s.resultsState === "final") {
    const second = await jolpicaResults(deps, s, kind);
    return second.ok ? save(second.rows, "jolpica", true) : later(deps, end, `Jolpica: ${second.reason}`);
  }

  const first = await openF1Results(deps, s, kind);
  if (first.ok) return save(first.rows, "openf1", false);
  if (unknown(first)) return { status: "needs_attention", message: first.reason };
  let note = `OpenF1: ${first.reason}`;
  if (deps.now() - end >= 2 * HOUR) {
    const second = await jolpicaResults(deps, s, kind);
    if (second.ok) return save(second.rows, "jolpica", false);
    if (unknown(second)) return { status: "needs_attention", message: why(second) };
    note += `. Jolpica: ${second.reason}`;
  }
  return later(deps, end, note);
}

async function doEvidence(deps: Deps, run: ClaimedRun, s: SessionContext, kind: SessionKind): Promise<Outcome> {
  const end = sessionEnd(s, kind);
  const failed: string[] = [];
  const key = s.sessionKey;
  if (key === null) return { status: "done", message: "No OpenF1 session key, so no evidence" };

  const part = async <T>(name: string, load: (key: number) => Promise<T[]>): Promise<T[]> => {
    try {
      return await load(key);
    } catch (e) {
      failed.push(`${name}: ${reasonOf(e)}`);
      return [];
    }
  };
  const drivers = await part("drivers", deps.openf1.drivers);
  const raceControl = await part("race_control", deps.openf1.raceControl);
  const radio = await part("team_radio", deps.openf1.teamRadio);
  const pits = await part("pit", deps.openf1.pit);
  const stints = await part("stints", deps.openf1.stints);

  let note = failed.join("; ");
  if (drivers.length === 0 || raceControl.length === 0) {
    note ||= "No evidence published yet";
  } else {
    const { rows, unknownDrivers } = toEvidence({ drivers, raceControl, radio, pits, stints }, s.entrants);
    await deps.db.saveEvidence(run.weekendId!, kind, rows);
    if (!failed.length) {
      const skipped = unknownDrivers.length ? `. Skipped unknown drivers: ${unknownDrivers.join(", ")}` : "";
      return { status: "done", message: `Saved evidence${skipped}` };
    }
  }
  // Evidence is optional, so it never raises needs_attention.
  const next = nextAttempt(deps.now(), end);
  return { status: next ? "retry" : "done", message: next ? note : `Gave up: ${note}`, next };
}

async function perform(deps: Deps, run: ClaimedRun): Promise<Outcome> {
  if (run.job === "calendar") {
    return { status: "done", message: `Calendar ${await syncCalendar(deps)}` };
  }
  if (run.weekendId === null || run.kind === null) {
    return { status: "needs_attention", message: "Run has no session" };
  }
  const now = deps.now();
  const s = await deps.db.loadSession(run.weekendId, run.kind, new Date(now));
  if (s.cancelled) return { status: "done", message: "Session cancelled" };
  const end = sessionEnd(s, run.kind);
  // A session that moved later: wait for it.
  if (now < end) return { status: "retry", message: "Session has not ended", next: new Date(end + 35 * MINUTE) };
  return run.job === "evidence" ? doEvidence(deps, run, s, run.kind) : doResults(deps, run, s, run.kind);
}

export async function runOne(deps: Deps): Promise<{ id: number; job: Job; status: FinishStatus } | null> {
  const run = await deps.db.claim();
  if (!run) return null;
  let outcome: Outcome;
  try {
    outcome = await perform(deps, run);
  } catch (e) {
    // The session may be unreadable here, so retry on a fixed gap.
    outcome = { status: "retry", message: reasonOf(e), next: new Date(deps.now() + HOUR) };
  }
  await deps.db.finish(run.id, outcome.status, outcome.message.slice(0, 500), outcome.next ?? null);
  return { id: run.id, job: run.job, status: outcome.status };
}

export async function ingest(deps: Deps, options: { forceCalendar: boolean }) {
  let calendar: "synced" | "failed" | "not_due" = "not_due";
  try {
    if (options.forceCalendar || calendarDue(await deps.db.calendarStatus(new Date(deps.now())), deps.now())) {
      calendar = await syncCalendar(deps);
    }
  } catch {
    calendar = "failed"; // The calendar must never block results.
  }
  return { calendar, run: await runOne(deps) };
}
