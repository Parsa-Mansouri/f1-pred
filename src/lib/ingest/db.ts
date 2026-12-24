/** The only code here that talks to Supabase. Takes the service client. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClaimedRun, IngestDb } from "./run";

const HOUR = 3_600_000;

interface Reply {
  data: unknown;
  error: { message: string } | null;
}
type Row = Record<string, unknown>;

async function unwrap(request: PromiseLike<Reply>, what: string): Promise<unknown> {
  const { data, error } = await request;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

/** The function returns camelCase JSON, or null when nothing is due. */
export function toClaimed(data: unknown): ClaimedRun | null {
  const row = (Array.isArray(data) ? data[0] : data) as Row | null | undefined;
  if (!row || row.id === null || row.id === undefined) return null;
  return {
    id: Number(row.id),
    job: row.job as ClaimedRun["job"],
    weekendId: (row.weekendId as number | null) ?? null,
    kind: (row.kind as ClaimedRun["kind"]) ?? null,
    attempts: Number(row.attempts ?? 0),
  };
}

export function createIngestDb(client: SupabaseClient): IngestDb {
  return {
    async claim() {
      return toClaimed(await unwrap(client.rpc("ingest_claim"), "ingest_claim"));
    },
    async finish(id, status, message, next) {
      await unwrap(
        client.rpc("ingest_finish", { p_id: id, p_status: status, p_message: message, p_next: next?.toISOString() ?? null }),
        "ingest_finish",
      );
    },
    async saveResults(weekendId, kind, rows, source, final) {
      await unwrap(
        client.rpc("ingest_save_results", { p_weekend: weekendId, p_kind: kind, p_rows: rows, p_source: source, p_final: final }),
        "ingest_save_results",
      );
    },
    async saveEvidence(weekendId, kind, rows) {
      await unwrap(client.rpc("ingest_save_evidence", { p_weekend: weekendId, p_kind: kind, p_rows: rows }), "ingest_save_evidence");
    },
    async syncCalendar(season, weekends) {
      await unwrap(client.rpc("ingest_sync_calendar", { p_season: season, p_weekends: weekends }), "ingest_sync_calendar");
    },
    async loadSession(weekendId, kind) {
      const weekend = (await unwrap(
        client.from("weekends").select("season").eq("id", weekendId).single(),
        "weekends",
      )) as { season: number };
      const sessions = (await unwrap(client.from("sessions").select("*").eq("weekend_id", weekendId), "sessions")) as Row[];
      const s = sessions.find((row) => row.kind === kind);
      if (!s) throw new Error("Session not found");
      const race = sessions.find((row) => row.kind === "race");
      const entries = (await unwrap(
        client.from("weekend_entries").select("driver_id, constructor_id, drivers(code), constructors(openf1_names)").eq("weekend_id", weekendId),
        "weekend_entries",
      )) as {
        driver_id: string;
        constructor_id: string;
        drivers: { code: string };
        constructors: { openf1_names: string[] };
      }[];
      return {
        season: weekend.season,
        startsAt: s.starts_at as string,
        endsAt: s.ends_at as string | null,
        adminStartsAt: s.admin_starts_at as string | null,
        cancelled: s.cancelled as boolean,
        sessionKey: s.openf1_session_key as number | null,
        gridSessionKey: s.openf1_grid_session_key as number | null,
        resultsState: s.results_state as "pending",
        raceStartsAt: ((race?.admin_starts_at ?? race?.starts_at) as string | undefined) ?? null,
        entrants: entries.map((e) => ({
          driverId: e.driver_id,
          constructorId: e.constructor_id,
          code: e.drivers.code,
          openf1Names: e.constructors.openf1_names,
        })),
      };
    },
    // `private.calendar_due()` in the schedule migration applies the same rule.
    async calendarStatus(now) {
      const last = (await unwrap(
        client.from("ingest_runs").select("next_attempt_at, finished_at").eq("job", "calendar")
          .is("weekend_id", null).order("finished_at", { ascending: false, nullsFirst: false }).limit(1),
        "ingest_runs",
      )) as { next_attempt_at: string; finished_at: string | null }[];
      const near = (await unwrap(
        client.from("sessions").select("weekend_id").eq("cancelled", false)
          .gte("starts_at", new Date(now.getTime() - 24 * HOUR).toISOString())
          .lte("starts_at", new Date(now.getTime() + 72 * HOUR).toISOString()).limit(1),
        "sessions",
      )) as unknown[];
      return {
        nextAt: last[0]?.next_attempt_at ?? null,
        finishedAt: last[0]?.finished_at ?? null,
        raceWeekend: near.length > 0,
      };
    },
    // Keeps the last success and the last failure apart, so a failure never hides when it last worked.
    async recordCalendar(message, at, next) {
      const ok = message.startsWith("Synced");
      const row = { status: "done", message: message.slice(0, 500), finished_at: at.toISOString(), next_attempt_at: next.toISOString() };
      const own = client.from("ingest_runs").update(row).eq("job", "calendar").is("weekend_id", null).eq("status", "done");
      const updated = (await unwrap(
        (ok ? own.like("message", "Synced%") : own.not("message", "like", "Synced%")).select("id"),
        "ingest_runs",
      )) as unknown[];
      if (updated.length === 0) await unwrap(client.from("ingest_runs").insert({ job: "calendar", ...row }), "ingest_runs");
    },
  };
}
