import { describe, expect, it } from "vitest";
import type { SeasonBundle, SeasonScore, ScoreLine, WeekendBundle } from "@/lib/types";
import { sampleGap } from "./fixture";
import { axisTicks, categoryStats, doubleState, gapSeries, hitRate, honourBoard, honours, leadText, strongest } from "./stats";

const weekend = (round: number, extra: Partial<WeekendBundle> = {}) =>
  ({
    id: round,
    round,
    name: `GP ${round}`,
    cancelled: false,
    hasSprint: false,
    categories: [{ deadlineAt: `2027-03-${String(round).padStart(2, "0")}T12:00:00Z` }],
    verdicts: [],
    doubledBy: [],
    sessions: [
      { kind: "qualifying", cancelled: false },
      { kind: "race", cancelled: false },
    ],
    results: { race: [{}] },
    ...extra,
  }) as unknown as WeekendBundle;

const line = (category: ScoreLine["category"], outcome: ScoreLine["outcome"], points = 0): ScoreLine => ({
  category,
  item: "x",
  outcome,
  points,
});

const score = (round: number, a: number, b: number, lines: ScoreLine[] = [], doubled = false) => ({
  weekendId: round,
  round,
  provisional: false,
  players: {
    a: { lines, base: a, doubled, total: a },
    b: { lines: [], base: b, doubled: false, total: b },
  },
});

const scores = (...weekends: ReturnType<typeof score>[]): SeasonScore => ({ weekends, title: {}, totals: {} });

describe("gapSeries", () => {
  it("runs the totals and marks who leads", () => {
    const series = gapSeries([weekend(2), weekend(1)], scores(score(1, 10, 4), score(2, 0, 20)), "a", "b");
    expect(series.map((p) => [p.round, p.left, p.right, p.gap])).toEqual([
      [1, 10, 4, 6],
      [2, 10, 24, -14],
    ]);
  });

  it("leaves out cancelled weekends and weekends without a race result", () => {
    const weekends = [weekend(1), weekend(2, { cancelled: true }), weekend(3, { results: {} })];
    expect(gapSeries(weekends, scores(score(1, 1, 0), score(3, 9, 0)), "a", "b")).toHaveLength(1);
  });

  it("counts a weekend whose race was cancelled after qualifying scored", () => {
    const sessions = [{ kind: "qualifying", cancelled: false }, { kind: "race", cancelled: true }] as WeekendBundle["sessions"];
    const results = { qualifying: [{}] } as unknown as WeekendBundle["results"];
    const series = gapSeries([weekend(1), weekend(2, { sessions, results })], scores(score(1, 1, 0), score(2, 6, 2)), "a", "b");
    expect(series.at(-1)).toMatchObject({ round: 2, left: 7, right: 2 });
  });

  it("holds a full season", () => {
    const rounds = Array.from({ length: 24 }, (_, i) => i + 1);
    const series = gapSeries(rounds.map((r) => weekend(r)), scores(...rounds.map((r) => score(r, 3, 1))), "a", "b");
    expect(series).toHaveLength(24);
    expect(series[23].gap).toBe(48);
    expect(sampleGap()).toHaveLength(24);
  });
});

describe("axisTicks and leadText", () => {
  it("climbs in round steps to a number that holds every total", () => {
    expect(axisTicks(0)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(axisTicks(209)).toEqual([0, 50, 100, 150, 200, 250]);
    expect(axisTicks(250)).toEqual([0, 50, 100, 150, 200, 250]);
    for (const most of [1, 37, 101, 640, 1203]) expect(axisTicks(most).at(-1)).toBeGreaterThanOrEqual(most);
  });

  it("names the leader", () => {
    expect(leadText(3, "Ana", "Bo")).toBe("Ana ahead by 3");
    expect(leadText(-3, "Ana", "Bo")).toBe("Bo ahead by 3");
    expect(leadText(0, "Ana", "Bo")).toBe("Level");
  });
});

describe("categoryStats", () => {
  const lines = [
    line("quali_top5", "exact", 3),
    line("quali_top5", "near", 1),
    line("quali_top5", "miss"),
    line("quali_top5", "pending"),
    line("bold", "no_pick"),
    line("flop", "void"),
  ];

  it("counts doubled points, exact hits and only decided picks", () => {
    const { rows, overall } = categoryStats([weekend(1)], scores(score(1, 8, 0, lines, true)), ["a", "b"]);
    expect(rows.find((r) => r.category === "quali_top5")?.players.a).toEqual({ points: 8, exact: 1, hits: 2, decided: 3 });
    expect(rows.some((r) => r.category === "sprint_top3")).toBe(false);
    expect(hitRate(overall.a)).toBe(67);
    expect(hitRate(overall.b)).toBeNull();
    expect(strongest(rows, "a", "b")).toBe("quali_top5");
    expect(strongest(rows, "b", "a")).toBeNull();
  });
});

describe("doubleState", () => {
  const season = (serverNow: string, weekends: WeekendBundle[]) => ({ serverNow, weekends }) as SeasonBundle;
  const doubled = weekend(5, { doubledBy: ["a"], results: {} });

  it("is unused, set before the first deadline, then played", () => {
    expect(doubleState(season("2027-03-01T00:00:00Z", [weekend(1)]), "a").kind).toBe("unused");
    expect(doubleState(season("2027-03-01T00:00:00Z", [doubled]), "a").kind).toBe("set");
    expect(doubleState(season("2027-03-06T00:00:00Z", [doubled]), "a").kind).toBe("played");
  });

  it("comes back when the weekend is cancelled", () => {
    expect(doubleState(season("2027-03-06T00:00:00Z", [{ ...doubled, cancelled: true }]), "a").kind).toBe("unused");
  });
});

describe("honours", () => {
  it("keeps agreed targets, newest first, and drops nobody", () => {
    const verdict = (category: "flop" | "surprise", agreed: unknown) =>
      ({ category, status: "agreed", agreed }) as WeekendBundle["verdicts"][number];
    const { fame, shame } = honours([
      weekend(1, { verdicts: [verdict("flop", { type: "driver", driverId: "x" })] }),
      weekend(2, { verdicts: [verdict("flop", { type: "team", constructorId: "y" }), verdict("surprise", { type: "nobody" })] }),
    ]);
    expect(shame.map((h) => h.weekend.round)).toEqual([2, 1]);
    expect(fame).toEqual([]);
  });
});

describe("honourBoard", () => {
  it("counts each driver or team once, most often named first", () => {
    const named = (round: number, driverId: string) => ({ weekend: weekend(round), target: { type: "driver" as const, driverId } });
    const board = honourBoard([named(4, "x"), named(3, "y"), named(2, "y")]);
    expect(board.map((b) => b.weekends.map((w) => w.round))).toEqual([[3, 2], [4]]);
  });
});
