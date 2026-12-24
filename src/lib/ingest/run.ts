/** Claims one due run, does it, and reports how it went. */
import type { ResultsState, SessionKind } from "@/lib/types";
import { DEFAULT_MINUTES, toCalendar, type CalendarWeekend } from "./calendar";
import { findRound, type Jolpica } from "./jolpica";
import { fromJolpica, fromOpenF1, toEvidence, type Entrant, type EvidenceUpdate, type IngestRow, type Normalized } from "./normalize";
import type { OpenF1 } from "./openf1";

export const SEASON = 2027;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A run that keeps throwing, for example on save, is handed to a person after this many claims. */
const MAX_ATTEMPTS = 24;

export type Job = "calendar" | "results" | "evidence" | "recheck";
export type FinishStatus = "done" | "retry" | "needs_attention";

export interface ClaimedRun {
  id: number;
  job: Job;
  weekendId: number | null;
  kind: SessionKind | null;
  /** Includes this claim. */
  attempts: number;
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
  saveEvidence(weekendId: number, kind: SessionKind, rows: EvidenceUpdate[]): Promise<void>;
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
    // The grid is extra, so its failure never holds up the classification.
    let gridError: string | null = null;
    const grid =
      kind === "qualifying" || s.gridSessionKey === null
        ? []
        : await deps.openf1.startingGrid(s.gridSessionKey).catch((e: unknown) => {
            gridError = `Starting grid unavailable (${reasonOf(e)})`;
            return [];
          });
    const out = fromOpenF1(kind, { results, drivers, grid }, s.entrants);
    if (out.ok && gridError) out.notes.push(gridError);
    return out;
  });
}

function jolpicaResults(deps: Deps, s: SessionContext, kind: SessionKind): Promise<Normalized> {
  return attempt(async () => {
    const round = s.raceStartsAt ? findRound(await deps.jolpica.races(s.season), s.raceStartsAt) : null;
    if (round === null) return { ok: false, reason: "No Jolpica race on that date", unknownDrivers: [] };
    const rows = await deps.jolpica.results(s.season, round, kind);
    const out = fromJolpica(kind, rows, s.entrants);
    if (out.ok || out.unknownDrivers.length || s.sessionKey === null) return out;
    // Somebody may have withdrawn. Without OpenF1's driver list the first answer stands.
    const drivers = await deps.openf1.drivers(s.sessionKey).catch(() => []);
    return fromJolpica(kind, rows, s.entrants, drivers);
  });
}

function later(deps: Deps, end: number, message: string): Outcome {
  const next = nextAttempt(deps.now(), end);
  return { status: next ? "retry" : "needs_attention", message, next };
}

async function doResults(deps: Deps, run: ClaimedRun, s: SessionContext, kind: SessionKind): Promise<Outcome> {
  const weekend = run.weekendId!;
  const end = sessionEnd(s, kind);
  const save = async (
    { rows, notes }: Extract<Normalized, { ok: true }>,
    source: "openf1" | "jolpica",
    final: boolean,
  ): Promise<Outcome> => {
    await deps.db.saveResults(weekend, kind, rows, source, final);
    return { status: "done", message: [`Saved ${rows.length} rows from ${source}`, ...notes].join(". ") };
  };
  const unknown = (r: Normalized) => !r.ok && r.unknownDrivers.length > 0;
  const why = (r: Normalized) => (r.ok ? "" : r.reason);

  if (run.job === "recheck") {
    const second = await jolpicaResults(deps, s, kind);
    if (second.ok) return save(second, "jolpica", true);
    if (unknown(second)) return { status: "needs_attention", message: why(second) };
    let note = `Jolpica: ${second.reason}`;
    // Never turn a final result back into a provisional one.
    if (s.resultsState !== "final") {
      const first = await openF1Results(deps, s, kind);
      if (first.ok) {
        // Without its grid this would blank one that is already stored.
        const gridLost = first.rows.every((row) => row.grid === null) && s.resultsState !== "pending";
        if (kind === "qualifying" || !gridLost) await deps.db.saveResults(weekend, kind, first.rows, "openf1", false);
        if (first.notes.length) note += `. ${first.notes.join(". ")}`;
      } else note += `. OpenF1: ${first.reason}`;
    }
    return later(deps, end, note);
  }

  // A requeue after the recheck goes back to the source that made the result final.
  if (s.resultsState === "final") {
    const second = await jolpicaResults(deps, s, kind);
    return second.ok ? save(second, "jolpica", true) : later(deps, end, `Jolpica: ${second.reason}`);
  }

  const first = await openF1Results(deps, s, kind);
  if (first.ok) return save(first, "openf1", false);
  if (unknown(first)) return { status: "needs_attention", message: first.reason };
  let note = `OpenF1: ${first.reason}`;
  if (deps.now() - end >= 2 * HOUR) {
    const second = await jolpicaResults(deps, s, kind);
    if (second.ok) return save(second, "jolpica", false);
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

  const part = async <T>(name: string, load: (key: number) => Promise<T[]>): Promise<T[] | null> => {
    try {
      return await load(key);
    } catch (e) {
      failed.push(`${name}: ${reasonOf(e)}`);
      return null;
    }
  };
  const drivers = await part("drivers", deps.openf1.drivers);
  const raceControl = await part("race_control", deps.openf1.raceControl);
  const radio = await part("team_radio", deps.openf1.teamRadio);
  const pits = await part("pit", deps.openf1.pit);
  const stints = await part("stints", deps.openf1.stints);

  // Only parts that arrived are sent. An empty list for these three means "not published yet".
  const have = {
    incidents: Boolean(raceControl?.length),
    radio: Boolean(radio?.length),
    pits: pits !== null,
    stints: Boolean(stints?.length),
  };
  let skipped = "";
  if (drivers?.length && Object.values(have).some(Boolean)) {
    const data = { drivers, raceControl: raceControl ?? [], radio: radio ?? [], pits: pits ?? [], stints: stints ?? [] };
    const { rows, unknownDrivers } = toEvidence(data, s.entrants);
    const updates = rows.map((row) => {
      const update: EvidenceUpdate = { ...row };
      for (const [name, present] of Object.entries(have)) if (!present) delete update[name as keyof typeof have];
      return update;
    });
    await deps.db.saveEvidence(run.weekendId!, kind, updates);
    if (unknownDrivers.length) skipped = `. Skipped unknown drivers: ${unknownDrivers.join(", ")}`;
  }

  const missing = [...failed];
  if (!drivers?.length) missing.push("no driver list yet");
  if (raceControl?.length === 0) missing.push("no race control yet");
  // Radio and tyres can trail by hours. After 12h an empty list is accepted.
  if (deps.now() - end < 12 * HOUR) {
    if (radio?.length === 0) missing.push("no radio yet");
    if (stints?.length === 0) missing.push("no stints yet");
  }
  if (!missing.length) return { status: "done", message: `Saved evidence${skipped}` };

  // Evidence is optional, so it never raises needs_attention here.
  const next = nextAttempt(deps.now(), end);
  const note = missing.join("; ") + skipped;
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
    outcome =
      run.attempts >= MAX_ATTEMPTS
        ? { status: "needs_attention", message: `Gave up after ${run.attempts} attempts: ${reasonOf(e)}` }
        : { status: "retry", message: reasonOf(e), next: new Date(deps.now() + HOUR) };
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
