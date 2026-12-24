import { describe, expect, it } from "vitest";
import drivers11388 from "../../../fixtures/openf1/drivers-11388.json";
import sprint11383 from "../../../fixtures/openf1/session_result-11383.json";
import race11388 from "../../../fixtures/openf1/session_result-11388.json";
import {
  CATEGORIES,
  type Category,
  type CategoryState,
  type PickTarget,
  type PickValue,
  type PWhatRoll,
  type ResultRow,
  type SeasonBundle,
  type VerdictState,
  type VoteTarget,
  type WeekendBundle,
} from "../types";
import { RULES } from "./rules";
import {
  categoryLines,
  categoryPoints,
  maxCategoryPoints,
  maxWeekendPoints,
  scoreSeason,
  sumPoints,
} from "./score";

const A = "a";
const B = "b";

/* ---------- Builders ---------- */

function row(driverId: string, position: number | null, extra: Partial<ResultRow> = {}): ResultRow {
  return {
    driverId,
    constructorId: "t",
    position,
    grid: null,
    status: "finished",
    laps: null,
    gapSeconds: null,
    lapsDown: null,
    qualifyingTimes: null,
    points: 0,
    overridden: false,
    ...extra,
  };
}

/** d1 first, d2 second, and so on. */
const grid = (n = 20) => Array.from({ length: n }, (_, i) => row(`d${i + 1}`, i + 1));

function cat(
  category: Category,
  picks: Record<string, PickValue> = {},
  extra: Partial<CategoryState> = {},
): CategoryState {
  return {
    category,
    deadlineAt: "2027-03-14T15:00:00Z",
    closedAt: "2027-03-14T15:00:00Z",
    voided: false,
    revealed: true,
    lockedBy: Object.keys(picks),
    picks,
    ...extra,
  };
}

const list = (category: "quali_top5" | "race_top5" | "sprint_top3", ...driverIds: string[]) =>
  ({ category, driverIds }) satisfies PickValue;
const flop = (target: PickTarget) => ({ category: "flop", target }) satisfies PickValue;
const surprise = (target: PickTarget) => ({ category: "surprise", target }) satisfies PickValue;
const bold = { category: "bold", text: "x" } satisfies PickValue;
const pwhat = (...rolls: [1 | 2 | 3, number, string | null][]): PickValue => ({
  category: "pwhat",
  rolls: rolls.map(([rollNo, position, driverId]): PWhatRoll => ({ rollNo, position, driverId })),
});

const driver = (driverId: string) => ({ type: "driver", driverId }) as const;
const team = (constructorId: string) => ({ type: "team", constructorId }) as const;

function verdict(category: "flop" | "surprise", agreed: VoteTarget | null): VerdictState {
  return { category, status: agreed ? "agreed" : "voting", round: 1, rounds: [], agreed };
}

function weekend(extra: Partial<WeekendBundle> = {}): WeekendBundle {
  return {
    id: 1,
    season: 2027,
    round: 1,
    name: "Test",
    location: "Test",
    hasSprint: false,
    cancelled: false,
    sessions: (["qualifying", "sprint", "race"] as const).map((kind) => ({
      kind,
      startsAt: "2027-03-14T15:00:00Z",
      cancelled: false,
      resultsState: "final" as const,
      resultsChangedAt: null,
    })),
    entries: [],
    categories: [],
    verdicts: [],
    rulings: [],
    doubledBy: [],
    results: { qualifying: grid(), sprint: grid(), race: grid() },
    ...extra,
  };
}

function bundle(weekends: WeekendBundle[], extra: Partial<SeasonBundle> = {}): SeasonBundle {
  return {
    season: 2027,
    serverNow: "2027-03-15T00:00:00Z",
    viewerId: A,
    players: [
      { id: A, slot: 1, name: "A", isAdmin: true },
      { id: B, slot: 2, name: "B", isAdmin: false },
    ],
    constructors: [],
    drivers: [],
    weekends,
    title: {
      deadlineAt: null,
      closedAt: null,
      revealed: false,
      lockedBy: [],
      picks: {},
      championDriverId: null,
      championConstructorId: null,
    },
    ...extra,
  };
}

const score = (w: WeekendBundle) => scoreSeason(bundle([w])).weekends[0];
const outcomes = (w: WeekendBundle, category: Category, player = A) =>
  categoryLines(score(w).players[player], category).map((l) => [l.outcome, l.points]);

/* ---------- Tests ---------- */

describe("top lists", () => {
  it("pays 3 for the exact spot, 1 inside the range, 0 outside or unclassified", () => {
    const results = [...grid(6), row("out", null, { status: "dnf" })];
    const w = weekend({
      results: { race: results },
      categories: [cat("race_top5", { a: list("race_top5", "d1", "d5", "d6", "out", "ghost") })],
    });
    expect(outcomes(w, "race_top5")).toEqual([
      ["exact", 3],
      ["near", 1],
      ["miss", 0],
      ["miss", 0],
      ["miss", 0],
    ]);
  });

  it("uses a range of three for the sprint", () => {
    const w = weekend({
      categories: [cat("sprint_top3", { a: list("sprint_top3", "d4", "d2", "d1") })],
    });
    expect(outcomes(w, "sprint_top3")).toEqual([
      ["miss", 0],
      ["exact", 3],
      ["near", 1],
    ]);
  });

  it("is pending without results", () => {
    const w = weekend({
      results: {},
      categories: [cat("quali_top5", { a: list("quali_top5", "d1", "d2", "d3", "d4", "d5") })],
    });
    expect(outcomes(w, "quali_top5")).toEqual(Array(5).fill(["pending", 0]));
    expect(score(w).provisional).toBe(true);
  });

  it("promotes others when a disqualification is corrected", () => {
    const categories = [cat("race_top5", { a: list("race_top5", "d2", "d3", "d4", "d5", "d6") })];
    const before = weekend({ categories });
    const after = weekend({
      categories,
      results: {
        race: [
          row("d1", null, { status: "dsq" }),
          ...grid()
            .slice(1)
            .map((r) => ({ ...r, position: r.position! - 1 })),
        ],
      },
    });
    expect(categoryPoints(score(before).players.a, "race_top5")).toBe(4);
    expect(categoryPoints(score(after).players.a, "race_top5")).toBe(15);
  });

  it("scores an admin override like any other result", () => {
    const race = grid().map((r) =>
      r.driverId === "d1"
        ? { ...r, position: 2, overridden: true }
        : r.driverId === "d2"
          ? { ...r, position: 1, overridden: true }
          : r,
    );
    const w = weekend({
      results: { race },
      categories: [cat("race_top5", { a: list("race_top5", "d2", "d1", "d3", "d4", "d5") })],
    });
    expect(categoryPoints(score(w).players.a, "race_top5")).toBe(15);
  });
});

describe("P-What", () => {
  it("pays 3 exact, 1 one place either side, 0 otherwise", () => {
    const w = weekend({
      categories: [
        cat("pwhat", {
          a: pwhat([1, 4, "d4"], [2, 10, "d9"], [3, 15, "d17"]),
          b: pwhat([1, 4, "d5"], [2, 10, "d11"], [3, 15, "d15"]),
        }),
      ],
    });
    expect(outcomes(w, "pwhat", A)).toEqual([
      ["exact", 3],
      ["near", 1],
      ["miss", 0],
    ]);
    expect(outcomes(w, "pwhat", B)).toEqual([
      ["near", 1],
      ["near", 1],
      ["exact", 3],
    ]);
  });

  it("voids a roll for both when nobody is classified there, even with a near driver", () => {
    const w = weekend({
      results: { race: grid(17) },
      categories: [
        cat("pwhat", { a: pwhat([1, 18, "d17"], [2, 1, "d1"]), b: pwhat([1, 18, null]) }),
      ],
    });
    expect(outcomes(w, "pwhat", A)).toEqual([
      ["void", 0],
      ["exact", 3],
      ["no_pick", 0],
    ]);
    expect(outcomes(w, "pwhat", B)).toEqual([
      ["void", 0],
      ["no_pick", 0],
      ["no_pick", 0],
    ]);
  });

  it("treats a timeout as no_pick and scores the answered rolls of a partial game", () => {
    const w = weekend({
      categories: [cat("pwhat", { a: pwhat([1, 3, null], [2, 7, "d7"]) })],
    });
    expect(outcomes(w, "pwhat", A)).toEqual([
      ["no_pick", 0],
      ["exact", 3],
      ["no_pick", 0],
    ]);
    expect(outcomes(w, "pwhat", B)).toEqual(Array(3).fill(["no_pick", 0]));
  });

  it("gives a driver who is not classified nothing", () => {
    const w = weekend({
      categories: [cat("pwhat", { a: pwhat([1, 1, "ghost"]) })],
    });
    expect(outcomes(w, "pwhat")[0]).toEqual(["miss", 0]);
  });
});

describe("flop and surprise", () => {
  const run = (target: PickTarget, agreed: VoteTarget | null) =>
    outcomes(
      weekend({
        categories: [cat("flop", { a: flop(target) })],
        verdicts: [verdict("flop", agreed)],
      }),
      "flop",
    )[0];

  it("pays 4 for a driver and 8 for a team on an exact match", () => {
    expect(run(driver("d1"), driver("d1"))).toEqual(["exact", 4]);
    expect(run(team("t1"), team("t1"))).toEqual(["exact", 8]);
    expect(run(driver("d1"), driver("d2"))).toEqual(["miss", 0]);
    expect(run(team("t1"), team("t2"))).toEqual(["miss", 0]);
  });

  it("gives no credit between a driver and that driver's team", () => {
    // Even with identical ids, the type has to match.
    expect(run(driver("x"), team("x"))).toEqual(["miss", 0]);
    expect(run(team("x"), driver("x"))).toEqual(["miss", 0]);
  });

  it("misses on an agreed nobody and is pending without agreement", () => {
    expect(run(driver("d1"), { type: "nobody" })).toEqual(["miss", 0]);
    expect(run(team("t1"), { type: "nobody" })).toEqual(["miss", 0]);
    expect(run(driver("d1"), null)).toEqual(["pending", 0]);
  });

  it("scores Other only from the opponent's ruling", () => {
    const w = (rulings: WeekendBundle["rulings"]) =>
      weekend({
        categories: [cat("surprise", { a: surprise({ type: "other", text: "engines" }) })],
        verdicts: [verdict("surprise", driver("d1"))],
        rulings,
      });
    const ruling = { category: "surprise", predictorId: A, ruledBy: B, cameTrue: true } as const;
    expect(outcomes(w([]), "surprise")).toEqual([["pending", 0]]);
    expect(outcomes(w([ruling]), "surprise")).toEqual([["exact", 4]]);
    expect(outcomes(w([{ ...ruling, cameTrue: false }]), "surprise")).toEqual([["miss", 0]]);
    expect(outcomes(w([{ ...ruling, ruledBy: A }]), "surprise")).toEqual([["pending", 0]]);
    expect(outcomes(w([{ ...ruling, predictorId: B, ruledBy: A }]), "surprise")).toEqual([
      ["pending", 0],
    ]);
  });
});

describe("bold", () => {
  it("is pending until ruled, then 5 or nothing", () => {
    const w = (cameTrue?: boolean) =>
      weekend({
        categories: [cat("bold", { a: bold })],
        rulings:
          cameTrue === undefined
            ? []
            : [{ category: "bold", predictorId: A, ruledBy: B, cameTrue }],
      });
    expect(outcomes(w(), "bold")).toEqual([["pending", 0]]);
    expect(outcomes(w(true), "bold")).toEqual([["exact", 5]]);
    expect(outcomes(w(false), "bold")).toEqual([["miss", 0]]);
  });
});

describe("visibility, voids and cancellation", () => {
  it("produces no lines for an unrevealed category that holds a pick", () => {
    const open = { revealed: false, closedAt: null };
    const w = weekend({
      categories: [
        cat("race_top5", { a: list("race_top5", "d1") }, open),
        cat("pwhat", {}, { ...open, lockedBy: [B] }),
      ],
    });
    expect(score(w).players.a.lines).toEqual([]);
    expect(score(w).players.b.lines).toEqual([]);
    expect(score(w).provisional).toBe(false);
  });

  it("marks a closed category without a pick as no_pick", () => {
    const w = weekend({ categories: CATEGORIES.map((c) => cat(c)) });
    const lines = score(w).players.a.lines;
    expect(lines.length).toBe(5 + 5 + 3 + 3 + 3);
    expect(lines.every((l) => l.outcome === "no_pick" && l.points === 0)).toBe(true);
    expect(score(w).provisional).toBe(false);
  });

  it("scores nothing for a voided category", () => {
    const w = weekend({
      categories: [cat("race_top5", { a: list("race_top5", "d1") }, { voided: true })],
    });
    expect(outcomes(w, "race_top5")).toEqual(Array(5).fill(["void", 0]));
    expect(score(w).provisional).toBe(false);
  });

  it("scores nothing and consumes no double on a cancelled weekend", () => {
    const w = weekend({
      cancelled: true,
      doubledBy: [A],
      categories: [cat("race_top5", { a: list("race_top5", "d1") })],
    });
    expect(score(w).players.a).toEqual({ lines: [], base: 0, doubled: false, total: 0 });
  });
});

describe("provisional", () => {
  const categories = [cat("race_top5", { a: list("race_top5", "d1", "d2", "d3", "d4", "d5") })];
  const withState = (kind: string, state: "provisional" | "needs_attention") => {
    const w = weekend({ categories });
    w.sessions = w.sessions.map((s) => (s.kind === kind ? { ...s, resultsState: state } : s));
    return score(w).provisional;
  };

  it("follows only the sessions that contribute", () => {
    expect(score(weekend({ categories })).provisional).toBe(false);
    expect(withState("race", "provisional")).toBe(true);
    expect(withState("race", "needs_attention")).toBe(true);
    expect(withState("qualifying", "provisional")).toBe(false);
  });
});

describe("season", () => {
  /** A full sprint weekend, added up by hand. */
  const sprintWeekend = (p: string, q: string): WeekendBundle =>
    weekend({
      hasSprint: true,
      doubledBy: [p],
      categories: CATEGORIES.map((category) => {
        const mine: Record<Category, PickValue> = {
          sprint_top3: list("sprint_top3", "d1", "d3", "d9"), // 3 + 1 + 0 = 4
          quali_top5: list("quali_top5", "d1", "d2", "d3", "d4", "d5"), // 15
          race_top5: list("race_top5", "d2", "d1", "d3", "d4", "d8"), // 1+1+3+3+0 = 8
          pwhat: pwhat([1, 5, "d5"], [2, 9, "d10"], [3, 12, "d1"]), // 3 + 1 + 0 = 4
          flop: flop(team("t1")), // 8
          surprise: surprise(driver("d7")), // 4
          bold, // 5
        };
        const theirs: PickValue =
          category === "pwhat"
            ? pwhat([1, 5, null], [2, 9, null], [3, 12, null])
            : category === "bold"
              ? bold
              : category === "flop"
                ? flop(driver("d1"))
                : category === "surprise"
                  ? surprise(driver("d2"))
                  : list(category, "d20");
        return cat(category, { [p]: mine[category], [q]: theirs });
      }),
      verdicts: [verdict("flop", team("t1")), verdict("surprise", driver("d7"))],
      rulings: [
        { category: "bold", predictorId: p, ruledBy: q, cameTrue: true },
        { category: "bold", predictorId: q, ruledBy: p, cameTrue: false },
      ],
    });

  it("adds up a sprint weekend, doubled only for the player who chose it", () => {
    const w = score(sprintWeekend(A, B));
    expect(w.players.a.base).toBe(4 + 15 + 8 + 4 + 8 + 4 + 5);
    expect(w.players.a).toMatchObject({ doubled: true, total: 96 });
    expect(w.players.b).toMatchObject({ doubled: false, base: 0, total: 0 });
    expect(w.provisional).toBe(false);
  });

  it("treats both players the same way", () => {
    const one = score(sprintWeekend(A, B));
    const two = score(sprintWeekend(B, A));
    expect(two.players.b).toEqual(one.players.a);
    expect(two.players.a).toEqual(one.players.b);
  });

  it("handles an empty season", () => {
    expect(scoreSeason(bundle([]))).toEqual({
      weekends: [],
      title: { a: [], b: [] },
      totals: { a: 0, b: 0 },
    });
  });

  it("pays 20 for each champion, pending until set, and never doubles it", () => {
    const title = {
      deadlineAt: "2027-03-14T15:00:00Z",
      closedAt: "2027-03-14T15:00:00Z",
      revealed: true,
      lockedBy: [A],
      picks: { a: { driverId: "d1", constructorId: "t1" } },
      championDriverId: null,
      championConstructorId: null,
    };
    const open = scoreSeason(bundle([], { title }));
    expect(open.title.a.map((l) => l.outcome)).toEqual(["pending", "pending"]);
    expect(open.title.b.map((l) => l.outcome)).toEqual(["no_pick", "no_pick"]);

    const done = scoreSeason(
      bundle([weekend({ doubledBy: [A] })], {
        title: { ...title, championDriverId: "d1", championConstructorId: "t1" },
      }),
    );
    expect(done.totals).toEqual({ a: 40, b: 0 });

    const hidden = scoreSeason(
      bundle([], { title: { ...title, revealed: false, closedAt: null } }),
    );
    expect(hidden.title).toEqual({ a: [], b: [] });
  });

  it("orders weekends by round", () => {
    const result = scoreSeason(bundle([weekend({ id: 2, round: 2 }), weekend()]));
    expect(result.weekends.map((w) => w.round)).toEqual([1, 2]);
  });
});

describe("maximums", () => {
  it("comes from RULES", () => {
    expect(maxCategoryPoints("flop")).toBe(RULES.verdict.team);
    expect(maxWeekendPoints(false)).toBe(15 + 15 + 9 + 8 + 8 + 5);
    expect(maxWeekendPoints(true)).toBe(maxWeekendPoints(false) + 9);
    expect(maxWeekendPoints(true, true)).toBe(maxWeekendPoints(true) * 2);
  });
});

describe("Singapore 2026", () => {
  const codes = new Map(drivers11388.map((d) => [d.driver_number, d.name_acronym]));
  const rows = (data: typeof race11388 | typeof sprint11383): ResultRow[] =>
    data.map((r) =>
      row(codes.get(r.driver_number)!, r.position ?? null, {
        status: r.dsq ? "dsq" : r.dns ? "dns" : r.dnf ? "dnf" : "finished",
        points: r.points ?? 0,
      }),
    );

  it("scores the real sprint and race", () => {
    // Sprint: VER, HAM, LEC. Race: VER, LEC, ANT, NOR, PIA, HAM.
    const w = weekend({
      name: "Singapore",
      hasSprint: true,
      results: { sprint: rows(sprint11383), race: rows(race11388) },
      categories: [
        cat("sprint_top3", {
          a: list("sprint_top3", "VER", "LEC", "ANT"),
          b: list("sprint_top3", "VER", "HAM", "LEC"),
        }),
        cat("race_top5", {
          a: list("race_top5", "VER", "ANT", "LEC", "NOR", "HAM"),
          b: list("race_top5", "VER", "LEC", "ANT", "NOR", "PIA"),
        }),
        cat("pwhat", { a: pwhat([1, 6, "HAM"], [2, 8, "LAW"], [3, 1, "LEC"]) }),
      ],
    });
    const { players } = score(w);
    expect(categoryPoints(players.a, "sprint_top3")).toBe(3 + 1 + 0);
    expect(categoryPoints(players.b, "sprint_top3")).toBe(9);
    expect(categoryPoints(players.a, "race_top5")).toBe(3 + 1 + 1 + 3 + 0);
    expect(categoryPoints(players.b, "race_top5")).toBe(15);
    // HAM was 6th, LAW 7th (one off), LEC 2nd (one off).
    expect(categoryPoints(players.a, "pwhat")).toBe(3 + 1 + 1);
    expect(players.a.total).toBe(17);
    expect(players.b.total).toBe(24);
  });
});

describe("properties", () => {
  /** A small seeded generator, so a failure can be replayed. */
  function random(seed: number) {
    let state = seed;
    const next = (n: number) => {
      state = (state * 48271) % 2147483647;
      return state % n;
    };
    const chance = () => next(4) === 0;
    const id = () => `d${next(22) + 1}`;
    const target = (): PickTarget =>
      [driver(id()), team(`t${next(3)}`), { type: "other" as const, text: "x" }][next(3)];

    const one = (round: number): WeekendBundle => {
      const positions: [number, number, number] = [next(18) + 1, next(18) + 1, next(18) + 1];
      const pick = (c: Category): PickValue => {
        if (c === "flop") return flop(target());
        if (c === "surprise") return surprise(target());
        if (c === "bold") return bold;
        if (c === "pwhat") {
          return pwhat(
            [1, positions[0], chance() ? null : id()],
            [2, positions[1], id()],
            [3, positions[2], id()],
          );
        }
        return list(c, id(), id(), id(), id(), id());
      };
      return weekend({
        id: round,
        round,
        cancelled: next(10) === 0,
        doubledBy: chance() ? [A] : chance() ? [B] : [],
        results: chance() ? {} : { qualifying: grid(), sprint: grid(), race: grid(next(10) + 10) },
        categories: CATEGORIES.map((c) => {
          const picks: Record<string, PickValue> = {};
          for (const p of [A, B]) if (!chance()) picks[p] = pick(c);
          return cat(c, picks, { voided: next(12) === 0, revealed: !chance() });
        }),
        verdicts: [
          verdict("flop", chance() ? null : driver(id())),
          verdict("surprise", chance() ? null : team(`t${next(3)}`)),
        ],
        rulings: chance() ? [] : [{ category: "bold", predictorId: A, ruledBy: B, cameTrue: true }],
      });
    };
    return Array.from({ length: next(6) + 1 }, (_, i) => one(i + 1));
  }

  it("keeps totals equal to the sum of lines, within the maximums, and is deterministic", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const input = bundle(random(seed));
      const copy = structuredClone(input);
      const result = scoreSeason(input);
      expect(input).toEqual(copy);
      expect(JSON.stringify(scoreSeason(input))).toBe(JSON.stringify(result));

      for (const player of [A, B]) {
        let total = sumPoints(result.title[player]);
        for (const w of result.weekends) {
          const s = w.players[player];
          expect(s.base).toBe(sumPoints(s.lines));
          expect(s.base).toBeLessThanOrEqual(maxWeekendPoints(true));
          expect(s.total).toBe(sumPoints(s.lines) * (s.doubled ? RULES.doubleMultiplier : 1));
          total += s.total;
        }
        expect(result.totals[player]).toBe(total);
      }
    }
  });
});
