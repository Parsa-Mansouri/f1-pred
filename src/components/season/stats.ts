/** Season sums for the season screens. Pure: no clock and no I/O. */
import {
  CATEGORIES,
  type Category,
  type SeasonBundle,
  type SeasonScore,
  type VoteTarget,
  type WeekendBundle,
} from "@/lib/types";
import { weekendDone } from "@/lib/view";

/** Finished once the race has a result, or once everything else has when the race was cancelled. */
export const isFinished = (weekend: WeekendBundle) =>
  !weekend.cancelled && (Boolean(weekend.results.race?.length) || weekendDone(weekend));

/** Cancelled as a whole, or one session at a time in admin until none was left. */
export const calledOff = (weekend: WeekendBundle) =>
  weekend.cancelled || (weekend.sessions.length > 0 && weekend.sessions.every((s) => s.cancelled));

export const calendar = (weekends: WeekendBundle[]) =>
  weekends.filter((w) => !w.cancelled).sort((a, b) => a.round - b.round);

export interface GapPoint {
  round: number;
  name: string;
  /** Running totals of weekend points, without title picks. */
  left: number;
  right: number;
  /** Positive means the left player leads. */
  gap: number;
  provisional: boolean;
}

/** Who led after each finished weekend. Points from a weekend still under way wait for its race. */
export function gapSeries(weekends: WeekendBundle[], scores: SeasonScore, leftId: string, rightId: string): GapPoint[] {
  let left = 0;
  let right = 0;
  return calendar(weekends)
    .filter(isFinished)
    .map((weekend) => {
      const score = scores.weekends.find((s) => s.weekendId === weekend.id);
      left += score?.players[leftId]?.total ?? 0;
      right += score?.players[rightId]?.total ?? 0;
      return {
        round: weekend.round,
        name: weekend.name,
        left,
        right,
        gap: left - right,
        provisional: score?.provisional ?? false,
      };
    });
}

/** Round numbers from zero up to the first that holds the value, at most five steps apart. */
export function axisTicks(most: number): number[] {
  const rough = Math.max(most, 10) / 5, size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * size).find((m) => m >= rough) ?? rough;
  return Array.from({ length: Math.ceil(Math.max(most, 10) / step) + 1 }, (_, i) => i * step);
}

export function leadText(gap: number, leftName: string, rightName: string): string {
  if (gap === 0) return "Level";
  return `${gap > 0 ? leftName : rightName} ahead by ${Math.abs(gap)}`;
}

export interface Tally {
  /** After the double-weekend multiplier, so categories add up to the weekend totals. */
  points: number;
  exact: number;
  hits: number;
  /** Picks that have been decided either way. */
  decided: number;
}

const emptyTally = (): Tally => ({ points: 0, exact: 0, hits: 0, decided: 0 });

export const hitRate = (tally: Tally): number | null =>
  tally.decided === 0 ? null : Math.round((tally.hits / tally.decided) * 100);

export interface CategoryStat {
  category: Category;
  players: Record<string, Tally>;
}

export function categoryStats(
  weekends: WeekendBundle[],
  scores: SeasonScore,
  playerIds: readonly string[],
): { rows: CategoryStat[]; overall: Record<string, Tally> } {
  const overall = Object.fromEntries(playerIds.map((id) => [id, emptyTally()]));
  const hasSprint = weekends.some((w) => !w.cancelled && w.hasSprint);
  const rows = CATEGORIES.filter((c) => hasSprint || c !== "sprint_top3").map((category) => {
    const players = Object.fromEntries(playerIds.map((id) => [id, emptyTally()]));
    for (const weekend of scores.weekends) {
      for (const id of playerIds) {
        const score = weekend.players[id];
        if (!score) continue;
        for (const line of score.lines) {
          if (line.category !== category) continue;
          const points = line.points * (score.doubled ? 2 : 1);
          const hit = line.outcome === "exact" || line.outcome === "near";
          for (const tally of [players[id], overall[id]]) {
            tally.points += points;
            if (line.outcome === "exact") tally.exact += 1;
            if (hit) tally.hits += 1;
            if (hit || line.outcome === "miss") tally.decided += 1;
          }
        }
      }
    }
    return { category, players };
  });
  return { rows, overall };
}

/** The category where this player is furthest ahead of the other, if they lead any. */
export function strongest(rows: CategoryStat[], playerId: string, otherId: string): Category | null {
  let best: { category: Category; lead: number } | null = null;
  for (const row of rows) {
    const lead = row.players[playerId].points - row.players[otherId].points;
    if (lead > 0 && (!best || lead > best.lead)) best = { category: row.category, lead };
  }
  return best?.category ?? null;
}

export type DoubleState = { kind: "unused" } | { kind: "set" | "played"; weekend: WeekendBundle };

/** A double is only "set" until that weekend's first deadline, then it has been played. */
export function doubleState(season: SeasonBundle, playerId: string): DoubleState {
  const weekend = calendar(season.weekends).find((w) => w.doubledBy.includes(playerId));
  if (!weekend) return { kind: "unused" };
  const first = Math.min(...weekend.categories.map((c) => Date.parse(c.deadlineAt)));
  const started = isFinished(weekend) || first <= Date.parse(season.serverNow);
  return { kind: started ? "played" : "set", weekend };
}

export interface Honour {
  weekend: WeekendBundle;
  target: Exclude<VoteTarget, { type: "nobody" }>;
}

/** Agreed surprises and flops, newest first. An agreed "nobody" is left out. */
export function honours(weekends: WeekendBundle[]): { fame: Honour[]; shame: Honour[] } {
  const agreed = (category: "surprise" | "flop") =>
    calendar(weekends)
      .reverse()
      .flatMap((weekend) => {
        const verdict = weekend.verdicts.find((v) => v.category === category && v.status === "agreed");
        const target = verdict?.agreed;
        return target && target.type !== "nobody" ? [{ weekend, target }] : [];
      });
  return { fame: agreed("surprise"), shame: agreed("flop") };
}

/** One line per driver or team, most often named first, then most recent. Expects newest first. */
export function honourBoard(items: Honour[]): { target: Honour["target"]; weekends: WeekendBundle[] }[] {
  const board = new Map<string, { target: Honour["target"]; weekends: WeekendBundle[] }>();
  for (const { target, weekend } of items) {
    const key = target.type === "driver" ? `driver ${target.driverId}` : `team ${target.constructorId}`;
    const entry = board.get(key);
    if (entry) entry.weekends.push(weekend);
    else board.set(key, { target, weekends: [weekend] });
  }
  return [...board.values()].sort((a, b) => b.weekends.length - a.weekends.length);
}
