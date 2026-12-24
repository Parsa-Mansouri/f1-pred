import "server-only";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { scoreSeason } from "@/lib/scoring/score";
import { SEASON } from "@/lib/season";
import { createPlayerClient } from "@/lib/supabase/server";
import type { EvidenceRow, PWhatGameState, SeasonBundle, SeasonScore, SessionKind, WeekendBundle } from "@/lib/types";

/** Everything the signed-in player may see, loaded once per request. */
export const getSeason = cache(async (): Promise<SeasonBundle> => {
  await connection(); // Supabase reads the clock to check the session, so never prerender this.
  const supabase = await createPlayerClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const { data, error } = await supabase.rpc("get_season_bundle", { p_season: SEASON });
  if (error) throw new Error(`Could not load the season (${error.code}: ${error.message})`);
  return data as SeasonBundle;
});

export const getScores = cache(async (): Promise<SeasonScore> => scoreSeason(await getSeason()));

export async function getWeekend(roundParam: string): Promise<{ season: SeasonBundle; weekend: WeekendBundle }> {
  const season = await getSeason();
  const weekend = season.weekends.find((w) => String(w.round) === roundParam);
  if (!weekend) notFound();
  return { season, weekend };
}

export async function getEvidence(weekendId: number, kind: SessionKind): Promise<EvidenceRow[]> {
  await connection(); // Supabase reads the clock to check the session, so never prerender this.
  const supabase = await createPlayerClient();
  const { data, error } = await supabase.rpc("get_evidence", { p_weekend: weekendId, p_kind: kind });
  if (error) throw new Error(`Could not load the evidence (${error.code}: ${error.message})`);
  return data as EvidenceRow[];
}

export async function getPWhatState(weekendId: number): Promise<PWhatGameState> {
  await connection(); // Supabase reads the clock to check the session, so never prerender this.
  const supabase = await createPlayerClient();
  const { data, error } = await supabase.rpc("pwhat_state", { p_weekend: weekendId });
  if (error) throw new Error(`Could not load P-What (${error.code}: ${error.message})`);
  return data as PWhatGameState;
}
