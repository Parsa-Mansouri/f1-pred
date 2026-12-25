import type { RuledCategory, SeasonBundle, WeekendBundle } from "@/lib/types";
import { sides } from "@/lib/view";

/** What the verdict still needs from the player looking: a vote, or a ruling on the other player's call. */
export function owedVerdict(season: SeasonBundle, weekend: WeekendBundle) {
  const { me, them } = sides(season);
  const vote = weekend.verdicts.find(
    (v) => v.status === "voting" && !v.rounds.some((r) => r.round === v.round && r.votedBy.includes(me.id)),
  );
  const toRule = (["flop", "surprise", "bold"] as RuledCategory[]).find((category) => {
    const state = weekend.categories.find((s) => s.category === category);
    const pick = state?.revealed && !state.voided ? state.picks[them.id] : undefined;
    const needs = pick?.category === "bold" || (pick && "target" in pick && pick.target.type === "other");
    return needs && !weekend.rulings.some((r) => r.category === category && r.predictorId === them.id && r.ruledBy === me.id);
  });
  return { vote, toRule };
}
