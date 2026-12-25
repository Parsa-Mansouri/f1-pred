import "server-only";
import { redirect } from "next/navigation";
import { getSeason } from "@/lib/data/season";
import { createPlayerClient } from "@/lib/supabase/server";
import type { SeasonBundle, SessionKind } from "@/lib/types";
import { sides } from "@/lib/view";

/** The season, for the admin only. Everyone else gets the change log, which both players can read. */
export async function getAdmin(): Promise<SeasonBundle> {
  const season = await getSeason();
  if (!sides(season).me.isAdmin) redirect("/admin/log");
  return season;
}

// getSeason() has already made these requests dynamic and checked who is signed in.
async function rows<T>(query: PromiseLike<{ data: unknown; error: { code: string; message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(`Could not load admin data (${error.code}: ${error.message})`);
  return data as T[];
}

export interface Run {
  id: number;
  job: "calendar" | "results" | "evidence" | "recheck";
  weekend_id: number | null;
  kind: SessionKind | null;
  status: "queued" | "running" | "done" | "retry" | "needs_attention";
  attempts: number;
  next_attempt_at: string;
  finished_at: string | null;
  message: string | null;
}

/** Runs that have been tried. Ones still waiting their turn have nothing to report. */
export async function getRuns(): Promise<Run[]> {
  const db = await createPlayerClient();
  return rows<Run>(
    db.from("ingest_runs")
      .select("id, job, weekend_id, kind, status, attempts, next_attempt_at, finished_at, message")
      .or("status.neq.queued,attempts.gt.0")
      .order("finished_at", { ascending: false, nullsFirst: false }),
  );
}

export interface SessionRow {
  kind: SessionKind;
  starts_at: string;
  admin_starts_at: string | null;
}

/** The bundle only carries the effective time. Moving a session needs both. */
export async function getSessionRows(weekendId: number): Promise<SessionRow[]> {
  const db = await createPlayerClient();
  return rows<SessionRow>(db.from("sessions").select("kind, starts_at, admin_starts_at").eq("weekend_id", weekendId));
}

export async function getSources(weekendId: number, kind: SessionKind) {
  const db = await createPlayerClient();
  const [fetched, overrides] = await Promise.all([
    rows<{ driver_id: string; source: "openf1" | "jolpica" }>(
      db.from("results").select("driver_id, source").eq("weekend_id", weekendId).eq("kind", kind),
    ),
    rows<{ driver_id: string; reason: string }>(
      db.from("result_overrides").select("driver_id, reason").eq("weekend_id", weekendId).eq("kind", kind),
    ),
  ]);
  return {
    source: Object.fromEntries(fetched.map((r) => [r.driver_id, r.source])),
    reason: Object.fromEntries(overrides.map((r) => [r.driver_id, r.reason])),
  };
}

export interface AuditRow {
  id: number;
  at: string;
  actor: string | null;
  action: string;
  weekend_id: number | null;
  detail: Record<string, unknown>;
}

export const LOG_LIMIT = 200;

export async function getAudit(): Promise<AuditRow[]> {
  const db = await createPlayerClient();
  return rows<AuditRow>(db.from("audit_log").select("*").order("id", { ascending: false }).limit(LOG_LIMIT));
}
