/** What the home screen derives from the season bundle. Pure, so it can run on the server. */
import { LOCATIONS, placeFor } from "@/components/scene/places";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import type { RuledCategory, SeasonBundle, WeekendBundle } from "@/lib/types";
import { calendar, calledOff, isFinished } from "@/components/season/stats";
import { isOpen, nextLock, sides, weekendDone } from "@/lib/view";

export const raceIn = (weekend: WeekendBundle) => Boolean(weekend.results.race?.length);

export const raceStart = (weekend: WeekendBundle) => weekend.sessions.find((s) => s.kind === "race")?.startsAt ?? null;

export const lowerFirst = (label: string) => label.replace(/^[A-Z](?!-)/, (c) => c.toLowerCase());

/** The first weekend that isn't over. A race whose results never arrive stops counting after four days. */
export function currentWeekend(season: SeasonBundle): WeekendBundle | undefined {
  const now = Date.parse(season.serverNow);
  return season.weekends
    .filter((w) => !calledOff(w) && !isFinished(w))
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

/** The next open pick on this weekend that this player has still to lock. */
export function nextTodo(season: SeasonBundle, weekend: WeekendBundle) {
  const order = weekendCategories(weekend.hasSprint);
  return weekend.categories
    .filter((s) => isOpen(s, season.serverNow) && !s.lockedBy.includes(season.viewerId))
    .sort((a, b) => Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt) || order.indexOf(a.category) - order.indexOf(b.category))[0];
}

/**
 * What the home screen counts down to: this player's next open pick on the weekend that locks next.
 * With nothing left to do there, the next deadline, and `allSet`.
 */
export function countdownTo(season: SeasonBundle) {
  const lock = nextLock(season);
  if (!lock) return null;
  const todo = nextTodo(season, lock.weekend);
  return { weekend: lock.weekend, state: todo ?? lock.state, allSet: !todo };
}

/** "Monaco's", for something that belongs to another weekend. */
const whose = ({ location, name }: WeekendBundle) => {
  // A circuit nobody has drawn borrows another's name, so keep what the calendar calls it.
  const known = location === "Sakhir" || LOCATIONS.includes(location);
  return `${known ? placeFor(location).name : location || name}'s`;
};

/** A vote or ruling from a finished weekend that is waiting on this player. */
function waitingOnMe(season: SeasonBundle): Action | null {
  const { me, them } = sides(season);
  for (const weekend of season.weekends.filter((w) => !w.cancelled && raceIn(w)).sort((a, b) => a.round - b.round)) {
    const action = (label: string): Action => ({ href: `/weekend/${weekend.round}/verdict`, label, note: weekend.name });

    const vote = weekend.verdicts.find(
      (v) => v.status === "voting" && !v.rounds.some((r) => r.round === v.round && r.votedBy.includes(me.id)),
    );
    // A raced weekend is never the one on screen, so the vote says whose it is.
    if (vote) return action(`Vote on ${whose(weekend)} ${lowerFirst(CATEGORY_LABEL[vote.category])}`);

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

/** Title picks are open and this player hasn't locked theirs. */
export function titleToPick({ title, serverNow, viewerId, weekends }: SeasonBundle): boolean {
  return (
    title.closedAt === null &&
    title.deadlineAt !== null &&
    Date.parse(serverNow) < Date.parse(title.deadlineAt) &&
    !title.lockedBy.includes(viewerId) &&
    Boolean(calendar(weekends)[0]?.entries.length)
  );
}

/** The next pick this player still has to lock, on the weekend that locks next. */
function nextPick(season: SeasonBundle): (Action & { deadlineAt: string }) | null {
  const lock = nextLock(season);
  if (!lock) return null;
  const { weekend } = lock;
  const todo = nextTodo(season, weekend);
  if (!todo) return null;
  const base = `/weekend/${weekend.round}`;
  return {
    href: todo.category === "pwhat" ? `${base}/p-what` : `${base}/pick/${todo.category}`,
    label: todo.category === "pwhat" ? "Play P-What" : `Pick ${lowerFirst(CATEGORY_LABEL[todo.category])}`,
    note: weekend.name,
    deadlineAt: todo.deadlineAt,
  };
}

const SOON = 24 * 3_600_000;

/**
 * The one main action. Title picks first, since they lock with the season's first session. Then a pick that
 * locks within a day, because a vote can wait and a deadline can't. Then votes and rulings, then other picks.
 */
export function mainAction(season: SeasonBundle): Action | null {
  if (titleToPick(season)) return { href: "/season/title", label: "Pick your champions", note: "They lock before the first session." };

  const pick = nextPick(season);
  const soon = pick && Date.parse(pick.deadlineAt) - Date.parse(season.serverNow) <= SOON;
  const action = (soon ? pick : null) ?? waitingOnMe(season) ?? pick;
  if (action) return { href: action.href, label: action.label, note: action.note };

  const next = currentWeekend(season);
  if (next) return { href: `/weekend/${next.round}`, label: `Open the ${next.name}`, note: "Nothing is waiting on you." };
  if (!season.weekends.length) return null;
  return season.weekends.every((w) => calledOff(w) || weekendDone(w))
    ? { href: "/?view=season", label: "See the final standings", note: "The season is over." }
    : { href: "/?view=season", label: "See the standings", note: "Nothing is waiting on you." };
}
