import { describe, expect, it } from "vitest";
import type { Category, CategoryState, SeasonBundle, WeekendBundle } from "@/lib/types";
import { countdownTo, currentWeekend, mainAction } from "./model";

const NOW = "2027-03-20T12:00:00Z";
const inHours = (hours: number) => new Date(Date.parse(NOW) + hours * 3_600_000).toISOString();

const state = (category: Category, hours: number, extra: Partial<CategoryState> = {}): CategoryState => ({
  category,
  deadlineAt: inHours(hours),
  closedAt: hours <= 0 ? inHours(hours) : null,
  voided: false,
  revealed: hours <= 0,
  lockedBy: [],
  picks: {},
  ...extra,
});

const weekend = (round: number, extra: Partial<WeekendBundle> = {}) =>
  ({
    id: round,
    round,
    name: `GP ${round}`,
    location: "Monte Carlo",
    cancelled: false,
    hasSprint: false,
    sessions: [
      { kind: "qualifying", startsAt: inHours(24 * (round - 2)), cancelled: false },
      { kind: "race", startsAt: inHours(24 * (round - 2)), cancelled: false },
    ],
    entries: [{ driverId: "x", constructorId: "y", carNumber: 1 }],
    categories: [],
    verdicts: [],
    rulings: [],
    doubledBy: [],
    results: {},
    ...extra,
  }) as unknown as WeekendBundle;

const raced = { qualifying: [{}], race: [{}] } as unknown as WeekendBundle["results"];
const voting = weekend(1, {
  results: raced,
  verdicts: [{ category: "flop", status: "voting", round: 1, rounds: [], agreed: null }],
});
const ruling = weekend(1, {
  results: raced,
  categories: [state("bold", -48, { picks: { b: { category: "bold", text: "Rain" } } })],
});

const season = (weekends: WeekendBundle[], title: Partial<SeasonBundle["title"]> = {}) =>
  ({
    serverNow: NOW,
    viewerId: "a",
    players: [
      { id: "a", slot: 1, name: "Ana", isAdmin: true },
      { id: "b", slot: 2, name: "Bo", isAdmin: false },
    ],
    weekends,
    title: { deadlineAt: inHours(-100), closedAt: inHours(-100), lockedBy: [], ...title },
  }) as unknown as SeasonBundle;

describe("mainAction", () => {
  const open = { deadlineAt: inHours(10), closedAt: null };
  const next = (hours: number) => weekend(2, { categories: [state("quali_top5", hours)] });

  it("puts open title picks ahead of the first weekend's picks", () => {
    const first = weekend(1, { categories: [state("quali_top5", 10)] });
    expect(mainAction(season([first], open))?.href).toBe("/season/title");
    expect(mainAction(season([first], { ...open, lockedBy: ["a"] }))?.href).toBe("/weekend/1/pick/quali_top5");
    expect(mainAction(season([first], { ...open, lockedBy: ["b"] }))?.href).toBe("/season/title");
  });

  it("does not ask for title picks after they close, or before there are drivers", () => {
    expect(mainAction(season([next(10)]))?.href).toBe("/weekend/2/pick/quali_top5");
    expect(mainAction(season([weekend(1, { entries: [] })], open))?.href).toBe("/weekend/1");
  });

  it("puts a pick that locks within 24 hours ahead of votes and rulings", () => {
    expect(mainAction(season([voting, next(24)]))?.href).toBe("/weekend/2/pick/quali_top5");
    expect(mainAction(season([ruling, next(2)]))?.href).toBe("/weekend/2/pick/quali_top5");
  });

  it("puts votes and rulings ahead of later picks", () => {
    expect(mainAction(season([voting, next(25)]))?.label).toBe("Vote on Monaco's big flop");
    expect(mainAction(season([ruling, next(25)]))?.label).toBe("Judge Bo's bold prediction");
  });

  it("offers later picks when nothing else waits", () => {
    expect(mainAction(season([weekend(1, { results: raced }), next(200)]))?.href).toBe("/weekend/2/pick/quali_top5");
  });

  it("ignores a soon pick that is already locked", () => {
    const locked = weekend(2, { categories: [state("quali_top5", 2, { lockedBy: ["a"] }), state("race_top5", 30)] });
    expect(mainAction(season([voting, locked]))?.label).toBe("Vote on Monaco's big flop");
  });

  it("names the weekend a vote comes from", () => {
    expect(mainAction(season([{ ...voting, location: "Silverstone" }, next(25)]))?.label).toBe("Vote on Silverstone's big flop");
    expect(mainAction(season([{ ...voting, location: "Imola" }, next(25)]))?.label).toBe("Vote on Imola's big flop");
  });
});

describe("countdownTo", () => {
  const picks = (...locked: Category[]) =>
    weekend(2, {
      categories: [["quali_top5", 2], ["race_top5", 30]].map(([c, hours]) =>
        state(c as Category, hours as number, { lockedBy: locked.includes(c as Category) ? ["a"] : ["b"] })),
    });

  it("counts down to this player's next open pick, past what they have locked", () => {
    expect(countdownTo(season([picks("quali_top5")]))).toMatchObject({ state: { category: "race_top5" }, allSet: false });
  });

  it("falls back to the next deadline when nothing is left to do", () => {
    expect(countdownTo(season([picks("quali_top5", "race_top5")]))).toMatchObject({ state: { category: "quali_top5" }, allSet: true });
  });

  it("has nothing to count once everything is closed", () => {
    expect(countdownTo(season([weekend(1, { categories: [state("quali_top5", -1)] })]))).toBeNull();
  });
});

describe("a cancelled race", () => {
  const noRace = weekend(1, {
    sessions: [
      { kind: "qualifying", startsAt: inHours(-26), cancelled: false },
      { kind: "race", startsAt: inHours(-2), cancelled: true },
    ] as WeekendBundle["sessions"],
    results: { qualifying: [{}] } as unknown as WeekendBundle["results"],
  });

  it("does not keep the weekend current, and lets the season end", () => {
    expect(currentWeekend(season([noRace, weekend(2)]))?.round).toBe(2);
    expect(mainAction(season([noRace]))?.label).toBe("See the final standings");
  });

  it("still waits for qualifying", () => {
    expect(currentWeekend(season([{ ...noRace, results: {} }]))?.round).toBe(1);
  });
});
