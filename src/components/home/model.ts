/** What the home screen derives from the season bundle. Pure, so it can run on the server. */
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import type { RuledCategory, SeasonBundle, WeekendBundle } from "@/lib/types";
import { isOpen, nextLock, sides } from "@/lib/view";

export const raceIn = (weekend: WeekendBundle) => Boolean(weekend.results.race?.length);

export const raceStart = (weekend: WeekendBundle) => weekend.sessions.find((s) => s.kind === "race")?.startsAt ?? null;

export const lowerFirst = (label: string) => label.replace(/^[A-Z](?!-)/, (c) => c.toLowerCase());

/** The first weekend that isn't over. A race whose results never arrive stops counting after four days. */
export function currentWeekend(season: SeasonBundle): WeekendBundle | undefined {
  const now = Date.parse(season.serverNow);
  return season.weekends
    .filter((w) => !w.cancelled && !raceIn(w))
    .sort((a, b) => a.round - b.round)
    .find((w) => {
      const start = raceStart(w);
      return !start || now - Date.parse(start) < 4 * 86_400_000;
    });
}

export interface Action {
  href: string;
  label: string;
  note: string;
}

/** A vote or ruling from a finished weekend that is waiting on this player. */
function waitingOnMe(season: SeasonBundle): Action | null {
  const { me, them } = sides(season);
  for (const weekend of season.weekends.filter((w) => !w.cancelled && raceIn(w)).sort((a, b) => a.round - b.round)) {
    const action = (label: string): Action => ({ href: `/weekend/${weekend.round}/verdict`, label, note: weekend.name });

    const vote = weekend.verdicts.find(
      (v) => v.status === "voting" && !v.rounds.some((r) => r.round === v.round && r.votedBy.includes(me.id)),
    );
    if (vote) return action(`Vote on the ${lowerFirst(CATEGORY_LABEL[vote.category])}`);

    const toRule = (["flop", "surprise", "bold"] as RuledCategory[]).find((category) => {
      const state = weekend.categories.find((s) => s.category === category);
      if (!state?.revealed || state.voided) return false;
      const pick = state.picks[them.id];
      const needsRuling =
        pick?.category === "bold" || (pick && "target" in pick && pick.target.type === "other");
      return (
        needsRuling &&
        !weekend.rulings.some((r) => r.category === category && r.predictorId === them.id && r.ruledBy === me.id)
      );
    });
    if (toRule) return action(`Judge ${them.name}'s ${lowerFirst(CATEGORY_LABEL[toRule])}`);
  }
  return null;
}

/** The one main action: a waiting vote or ruling, then the next pick, then the next weekend. */
export function mainAction(season: SeasonBundle): Action | null {
  const waiting = waitingOnMe(season);
  if (waiting) return waiting;

  const { me } = sides(season);
  const lock = nextLock(season);
  if (lock) {
    const { weekend } = lock;
    const order = weekendCategories(weekend.hasSprint);
    const todo = weekend.categories
      .filter((s) => isOpen(s, season.serverNow) && !s.lockedBy.includes(me.id))
      .sort((a, b) => Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt) || order.indexOf(a.category) - order.indexOf(b.category))[0];
    if (todo) {
      const base = `/weekend/${weekend.round}`;
      return {
        href: todo.category === "pwhat" ? `${base}/p-what` : `${base}/pick/${todo.category}`,
        label: todo.category === "pwhat" ? "Play P-What" : `Pick ${lowerFirst(CATEGORY_LABEL[todo.category])}`,
        note: weekend.name,
      };
    }
  }

  const next = currentWeekend(season);
  if (next) return { href: `/weekend/${next.round}`, label: `Open the ${next.name}`, note: "Nothing is waiting on you." };
  return season.weekends.length ? { href: "/season", label: "See the final standings", note: "The season is over." } : null;
}
