/**
 * The season scorer. Pure: no clock and no I/O, so corrections, votes and overrides
 * apply simply by scoring the latest bundle again.
 */
import {
  CATEGORIES,
  CATEGORY_SESSION,
  type Category,
  type CategoryState,
  type PickValue,
  type PlayerWeekendScore,
  type PWhatRoll,
  type ResultRow,
  type ScoreLine,
  type SeasonBundle,
  type SeasonScore,
  type SeasonTitleState,
  type SessionKind,
  type VerdictCategory,
  type WeekendBundle,
  type WeekendScore,
} from "../types";
import { RULES } from "./rules";

export type TopListCategory = "quali_top5" | "race_top5" | "sprint_top3";

/** How many places each top list predicts. */
export const TOP_LIST_SIZE: Record<TopListCategory, number> = {
  quali_top5: 5,
  race_top5: 5,
  sprint_top3: 3,
};

/** Before the double-weekend multiplier. */
export function sumPoints(lines: readonly ScoreLine[]): number {
  return lines.reduce((sum, line) => sum + line.points, 0);
}

export function categoryLines(
  score: PlayerWeekendScore,
  category: ScoreLine["category"],
): ScoreLine[] {
  return score.lines.filter((line) => line.category === category);
}

/** What one category gave a player, before the double-weekend multiplier. */
export function categoryPoints(
  score: PlayerWeekendScore,
  category: ScoreLine["category"],
): number {
  return sumPoints(categoryLines(score, category));
}

/** The most one category can give, before the multiplier. */
export function maxCategoryPoints(category: Category): number {
  switch (category) {
    case "quali_top5":
    case "race_top5":
    case "sprint_top3":
      return TOP_LIST_SIZE[category] * RULES.topList.exact;
    case "pwhat":
      return RULES.pwhat.rolls * RULES.pwhat.exact;
    case "flop":
    case "surprise":
      return Math.max(RULES.verdict.driver, RULES.verdict.team, RULES.verdict.other);
    case "bold":
      return RULES.bold;
  }
}

export function maxWeekendPoints(hasSprint: boolean, doubled = false): number {
  const base = CATEGORIES.filter((c) => hasSprint || c !== "sprint_top3").reduce(
    (sum, c) => sum + maxCategoryPoints(c),
    0,
  );
  return doubled ? base * RULES.doubleMultiplier : base;
}

function itemsFor(category: Category): string[] {
  switch (category) {
    case "quali_top5":
    case "race_top5":
    case "sprint_top3":
      return Array.from({ length: TOP_LIST_SIZE[category] }, (_, i) => `p${i + 1}`);
    case "pwhat":
      return Array.from({ length: RULES.pwhat.rolls }, (_, i) => `roll${i + 1}`);
    case "flop":
    case "surprise":
      return ["target"];
    case "bold":
      return ["bold"];
  }
}

function line(
  category: ScoreLine["category"],
  item: string,
  outcome: ScoreLine["outcome"],
  points = 0,
): ScoreLine {
  return { category, item, points, outcome };
}

function resultsFor(weekend: WeekendBundle, kind: SessionKind): ResultRow[] | null {
  const rows = weekend.results[kind];
  return rows && rows.length > 0 ? rows : null;
}

function scoreTopList(
  category: TopListCategory,
  driverIds: string[],
  results: ResultRow[] | null,
): ScoreLine[] {
  const size = TOP_LIST_SIZE[category];
  const positions = new Map(results?.map((r) => [r.driverId, r.position]));
  return itemsFor(category).map((item, i) => {
    const driverId = driverIds[i];
    if (driverId === undefined) return line(category, item, "no_pick");
    if (!results) return line(category, item, "pending");
    const position = positions.get(driverId) ?? null;
    if (position === i + 1) return line(category, item, "exact", RULES.topList.exact);
    if (position !== null && position <= size) {
      return line(category, item, "near", RULES.topList.wrongSpot);
    }
    return line(category, item, "miss");
  });
}

/** Both players get the same positions, so either player's rolls can tell us them. */
function rolledPositions(state: CategoryState): Map<number, number> {
  const positions = new Map<number, number>();
  for (const pick of Object.values(state.picks)) {
    if (pick.category !== "pwhat") continue;
    for (const roll of pick.rolls) positions.set(roll.rollNo, roll.position);
  }
  return positions;
}

function scorePWhat(
  rolls: PWhatRoll[],
  positions: Map<number, number>,
  results: ResultRow[] | null,
): ScoreLine[] {
  return itemsFor("pwhat").map((item, i) => {
    const rollNo = i + 1;
    const position = positions.get(rollNo);
    if (position !== undefined && results && !results.some((r) => r.position === position)) {
      return line("pwhat", item, "void");
    }
    const driverId = rolls.find((r) => r.rollNo === rollNo)?.driverId;
    if (position === undefined || !driverId) return line("pwhat", item, "no_pick");
    if (!results) return line("pwhat", item, "pending");
    const actual = results.find((r) => r.driverId === driverId)?.position ?? null;
    if (actual === position) return line("pwhat", item, "exact", RULES.pwhat.exact);
    if (actual !== null && Math.abs(actual - position) === 1) {
      return line("pwhat", item, "near", RULES.pwhat.near);
    }
    return line("pwhat", item, "miss");
  });
}

/** The opponent's decision, or null while there is none. */
function rulingFor(
  weekend: WeekendBundle,
  category: VerdictCategory | "bold",
  playerId: string,
): boolean | null {
  const ruling = weekend.rulings.find(
    (r) => r.category === category && r.predictorId === playerId && r.ruledBy !== playerId,
  );
  return ruling ? ruling.cameTrue : null;
}

function scoreRuled(
  category: VerdictCategory | "bold",
  item: string,
  cameTrue: boolean | null,
  points: number,
): ScoreLine {
  if (cameTrue === null) return line(category, item, "pending");
  return cameTrue ? line(category, item, "exact", points) : line(category, item, "miss");
}

function scoreVerdict(
  weekend: WeekendBundle,
  category: VerdictCategory,
  playerId: string,
  pick: Extract<PickValue, { category: VerdictCategory }>,
): ScoreLine {
  const { target } = pick;
  if (target.type === "other") {
    return scoreRuled(
      category,
      "target",
      rulingFor(weekend, category, playerId),
      RULES.verdict.other,
    );
  }
  const verdict = weekend.verdicts.find((v) => v.category === category);
  const agreed = verdict?.status === "agreed" ? verdict.agreed : null;
  if (!agreed) return line(category, "target", "pending");
  if (target.type === "driver") {
    return agreed.type === "driver" && agreed.driverId === target.driverId
      ? line(category, "target", "exact", RULES.verdict.driver)
      : line(category, "target", "miss");
  }
  return agreed.type === "team" && agreed.constructorId === target.constructorId
    ? line(category, "target", "exact", RULES.verdict.team)
    : line(category, "target", "miss");
}

/** No lines at all while the category could still hide this player's pick. */
function scoreCategory(
  weekend: WeekendBundle,
  state: CategoryState,
  playerId: string,
): ScoreLine[] {
  const { category } = state;
  const all = (outcome: ScoreLine["outcome"]) =>
    itemsFor(category).map((item) => line(category, item, outcome));

  if (state.voided) return all("void");
  if (!state.revealed) {
    return state.closedAt !== null && !state.lockedBy.includes(playerId) ? all("no_pick") : [];
  }

  const results = resultsFor(weekend, CATEGORY_SESSION[category]);
  const pick = state.picks[playerId];

  // P-What can void a roll even for a player who never played it.
  if (category === "pwhat") {
    const rolls = pick?.category === "pwhat" ? pick.rolls : [];
    return scorePWhat(rolls, rolledPositions(state), results);
  }
  if (!pick || pick.category !== category) return all("no_pick");

  switch (pick.category) {
    case "quali_top5":
    case "race_top5":
    case "sprint_top3":
      return scoreTopList(pick.category, pick.driverIds, results);
    case "flop":
    case "surprise":
      return [scoreVerdict(weekend, pick.category, playerId, pick)];
    case "bold":
      return [scoreRuled("bold", "bold", rulingFor(weekend, "bold", playerId), RULES.bold)];
  }
}

function scoreWeekend(weekend: WeekendBundle, playerIds: string[]): WeekendScore {
  // CATEGORIES fixes the line order, whatever order the database returned.
  const states = weekend.cancelled
    ? []
    : CATEGORIES.flatMap((c) => weekend.categories.find((s) => s.category === c) ?? []);

  const players: WeekendScore["players"] = {};
  const contributing = new Set<SessionKind>();
  let pending = false;

  for (const playerId of playerIds) {
    const lines = states.flatMap((state) => {
      const scored = scoreCategory(weekend, state, playerId);
      if (scored.some((l) => l.outcome !== "void" && l.outcome !== "no_pick")) {
        contributing.add(CATEGORY_SESSION[state.category]);
      }
      return scored;
    });
    pending ||= lines.some((l) => l.outcome === "pending");
    const base = sumPoints(lines);
    const doubled = !weekend.cancelled && weekend.doubledBy.includes(playerId);
    players[playerId] = {
      lines,
      base,
      doubled,
      total: doubled ? base * RULES.doubleMultiplier : base,
    };
  }

  const unsettled = weekend.sessions.some(
    (s) =>
      contributing.has(s.kind) &&
      s.resultsState !== "final" &&
      // A partly hand-entered result is still pending, but already scores.
      (s.resultsState !== "pending" || Boolean(weekend.results[s.kind]?.length)),
  );

  return {
    weekendId: weekend.id,
    round: weekend.round,
    players,
    provisional: pending || unsettled,
  };
}

function scoreTitle(title: SeasonTitleState, playerId: string): ScoreLine[] {
  const items = [
    {
      item: "driver",
      champion: title.championDriverId,
      picked: title.picks[playerId]?.driverId,
      points: RULES.season.driversChampion,
    },
    {
      item: "constructor",
      champion: title.championConstructorId,
      picked: title.picks[playerId]?.constructorId,
      points: RULES.season.constructorsChampion,
    },
  ];

  if (!title.revealed) {
    const missed = title.closedAt !== null && !title.lockedBy.includes(playerId);
    return missed ? items.map(({ item }) => line("title", item, "no_pick")) : [];
  }

  return items.map(({ item, champion, picked, points }) => {
    if (!picked) return line("title", item, "no_pick");
    if (!champion) return line("title", item, "pending");
    return picked === champion
      ? line("title", item, "exact", points)
      : line("title", item, "miss");
  });
}

export function scoreSeason(bundle: SeasonBundle): SeasonScore {
  const playerIds = [...bundle.players].sort((a, b) => a.slot - b.slot).map((p) => p.id);
  const weekends = [...bundle.weekends]
    .sort((a, b) => a.round - b.round)
    .map((weekend) => scoreWeekend(weekend, playerIds));

  const title: SeasonScore["title"] = {};
  const totals: SeasonScore["totals"] = {};
  for (const playerId of playerIds) {
    title[playerId] = scoreTitle(bundle.title, playerId);
    totals[playerId] =
      sumPoints(title[playerId]) +
      weekends.reduce((sum, w) => sum + w.players[playerId].total, 0);
  }

  return { weekends, title, totals };
}
