"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { defaultCar, parseCar, type CarDesign } from "@/lib/cars/design";
import { IMAGE_BUCKET } from "@/lib/cars/image";
import { createPlayerClient } from "@/lib/supabase/server";
import { SEASON } from "@/lib/season";
import type {
  Category, PickTarget, PWhatGameState, ResultStatus, RuledCategory, SessionKind, VerdictCategory, VoteTarget,
} from "@/lib/types";
import { toFailure, type ActionResult } from "./errors";

// The database functions check who is calling, the clock and every rule. These only pass values on.
async function call<T = undefined>(fn: string, args: Record<string, unknown>): Promise<ActionResult<T>> {
  try {
    const supabase = await createPlayerClient();
    const { data, error } = await supabase.rpc(fn, args);
    if (error) return toFailure(error);
    refresh();
    return { ok: true, data: (data ?? undefined) as T };
  } catch (error) {
    return toFailure({ message: error instanceof Error ? error.message : "unknown" });
  }
}

/* ---------- Session ---------- */

export async function signIn(email: string, password: string): Promise<ActionResult> {
  const supabase = await createPlayerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return error.status === 400
      ? { ok: false, code: "bad_login", message: "That email and password don't match." }
      : { ok: false, code: "unknown", message: "Couldn't sign you in. Check your connection and try again." };
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createPlayerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

/* ---------- Picks ---------- */

export async function lockTopList(
  weekendId: number, category: Extract<Category, "quali_top5" | "race_top5" | "sprint_top3">, driverIds: string[],
) {
  return call("lock_pick", { p_weekend: weekendId, p_category: category, p_pick: { driverIds } });
}

export async function lockTarget(weekendId: number, category: VerdictCategory, target: PickTarget) {
  return call("lock_pick", { p_weekend: weekendId, p_category: category, p_pick: { target } });
}

export async function lockBold(weekendId: number, text: string) {
  return call("lock_pick", { p_weekend: weekendId, p_category: "bold", p_pick: { text } });
}

/** Starting and reading are separate on purpose: see pwhat_start in docs/contracts.md. */
export async function startRoll(weekendId: number): Promise<ActionResult<PWhatGameState>> {
  const started = await call<PWhatGameState>("pwhat_start", { p_weekend: weekendId });
  return started.ok ? readRolls(weekendId) : started;
}

export async function answerRoll(weekendId: number, rollNo: number, driverId: string) {
  return call<PWhatGameState>("pwhat_answer", { p_weekend: weekendId, p_roll: rollNo, p_driver: driverId });
}

export async function readRolls(weekendId: number) {
  return call<PWhatGameState>("pwhat_state", { p_weekend: weekendId });
}

export async function setDouble(weekendId: number, on: boolean) {
  return call("set_double", { p_weekend: weekendId, p_on: on });
}

export async function lockSeasonPicks(driverId: string, constructorId: string) {
  return call("lock_season_picks", { p_season: SEASON, p_driver: driverId, p_constructor: constructorId });
}

/* ---------- Garage ---------- */

export async function saveCar(design: CarDesign): Promise<ActionResult> {
  const result = await call("save_car", { p_design: parseCar(design, defaultCar(1)) });
  if (result.ok) {
    // Tidying up can fail without the player needing to know: the next save tries again.
    try {
      const supabase = await createPlayerClient();
      const { data } = await supabase.rpc("unused_car_images", {});
      if (Array.isArray(data) && data.length) await supabase.storage.from(IMAGE_BUCKET).remove(data);
    } catch { /* see above */ }
  }
  return result;
}

/* ---------- Votes and rulings ---------- */

export async function castVote(weekendId: number, category: VerdictCategory, vote: VoteTarget, bothSides: boolean) {
  return call("cast_vote", { p_weekend: weekendId, p_category: category, p_vote: vote, p_both_sides: bothSides });
}

export async function rulePick(weekendId: number, category: RuledCategory, cameTrue: boolean) {
  return call("rule_pick", { p_weekend: weekendId, p_category: category, p_came_true: cameTrue });
}

/* ---------- Admin ---------- */

export interface OverrideRow {
  driverId: string;
  constructorId: string;
  position: number | null;
  grid: number | null;
  status: ResultStatus;
}

export async function overrideResult(weekendId: number, kind: SessionKind, rows: OverrideRow[], reason: string) {
  return call("admin_override_result", { p_weekend: weekendId, p_kind: kind, p_rows: rows, p_reason: reason });
}

export async function clearOverride(weekendId: number, kind: SessionKind, driverId: string) {
  return call("admin_clear_override", { p_weekend: weekendId, p_kind: kind, p_driver: driverId });
}

/** A null start means the calendar's own time. */
export async function setSession(weekendId: number, kind: SessionKind, startsAt: string | null, cancelled: boolean) {
  return call("admin_set_session", { p_weekend: weekendId, p_kind: kind, p_starts_at: startsAt, p_cancelled: cancelled });
}

export async function addDriver(id: string, code: string, first: string, last: string) {
  return call("admin_add_driver", { p_id: id, p_code: code, p_first: first, p_last: last });
}

export async function setEntry(weekendId: number, driverId: string, constructorId: string, carNumber: number) {
  return call("admin_set_entry", {
    p_weekend: weekendId, p_driver: driverId, p_constructor: constructorId, p_car_number: carNumber,
  });
}

export async function removeEntry(weekendId: number, driverId: string) {
  return call("admin_remove_entry", { p_weekend: weekendId, p_driver: driverId });
}

export async function setChampions(driverId: string, constructorId: string) {
  return call("admin_set_champions", { p_season: SEASON, p_driver: driverId, p_constructor: constructorId });
}

export async function requeueSession(weekendId: number, kind: SessionKind) {
  return call("admin_requeue", { p_weekend: weekendId, p_kind: kind });
}
