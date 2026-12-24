/** Locking: shapes, deadlines, races, moved and cancelled sessions, and the double weekend. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ONE, TWO, TOP5, category, clearPicks, clients, lock, makeWeekend, move, outcome, pwhatStart, refuses,
  sleep, sql, sqlAsync, weekend, wipe,
} from "./helpers";

let c: Awaited<ReturnType<typeof clients>>;
beforeAll(async () => {
  wipe();
  c = await clients();
});
afterAll(wipe);

const bold = { text: "a safety car decides it" };

describe("shapes", () => {
  let w: number;
  beforeAll(() => {
    w = makeWeekend();
  });

  it.each([
    ["quali_top5", { driverIds: ["leclerc", "leclerc", "norris", "piastri", "russell"] }],
    ["quali_top5", { driverIds: TOP5.slice(0, 4) }],
    ["race_top5", { driverIds: [...TOP5, "albon"] }],
    ["race_top5", { driverIds: [...TOP5.slice(0, 4), "ocon"] }],
    ["race_top5", { driverIds: [...TOP5.slice(0, 4), 5] }],
    ["race_top5", { driverIds: "leclerc" }],
    ["sprint_top3", { driverIds: TOP5 }],
    ["sprint_top3", {}],
    ["flop", { target: { type: "driver", driverId: "ocon" } }],
    ["flop", { target: { type: "team", constructorId: "lotus" } }],
    ["flop", { target: { type: "nobody" } }],
    ["surprise", { target: { type: "other", text: " a " } }],
    ["surprise", { driverId: "albon" }],
    ["bold", { text: "x".repeat(281) }],
    ["bold", { text: 12345 }],
    ["pwhat", { driverIds: TOP5 }],
  ])("rejects %s %j", async (cat, pick) => {
    expect(await lock(c.one, w, cat, pick)).toBe("invalid_pick");
    expect((await category(c.one, w, cat)).lockedBy).toEqual([]);
  });

  it("accepts a team and returns it as a PickTarget", async () => {
    expect(await lock(c.one, w, "flop", { target: { type: "team", constructorId: "ferrari", driverId: "x" } })).toBe("ok");
    expect((await category(c.one, w, "flop")).picks[ONE]).toEqual(
      { category: "flop", target: { type: "team", constructorId: "ferrari" } });
  });

  it("is immutable", async () => {
    expect(await lock(c.one, w, "quali_top5", { driverIds: TOP5 })).toBe("ok");
    expect(await lock(c.one, w, "quali_top5", { driverIds: [...TOP5].reverse() })).toBe("already_locked");
    expect((await category(c.one, w, "quali_top5")).picks[ONE]).toEqual({ category: "quali_top5", driverIds: TOP5 });
    for (const table of ["picks", "locks"]) {
      expect((await c.one.from(table).delete().eq("weekend_id", w)).error?.code).toBe("42501");
    }
  });

  it("has no sprint category without a sprint, and no unknown weekend", async () => {
    const plain = makeWeekend({ sprint: false });
    expect((await weekend(c.one, plain)).categories.map((x) => x.category)).not.toContain("sprint_top3");
    expect(await lock(c.one, plain, "sprint_top3", { driverIds: TOP5.slice(0, 3) })).toBe("closed");
    expect(await lock(c.one, -1, "bold", bold)).toBe("closed");
  });
});

describe("deadlines", () => {
  it("refuses at or after the deadline, even before the category is marked closed", async () => {
    const w = makeWeekend();
    sql(`update public.category_state set deadline_at = clock_timestamp() - interval '1 millisecond'
      where weekend_id = ${w} and category = 'bold';`);
    expect(await lock(c.one, w, "bold", bold)).toMatch(/^(too_late|closed)$/);
  });

  it("refuses a lock that waited on the row past the deadline", async () => {
    const w = makeWeekend();
    const holder = sqlAsync(`begin;
      update public.category_state set deadline_at = clock_timestamp() + interval '2.5 seconds'
      where weekend_id = ${w} and category = 'bold';
      select pg_sleep(4);
      commit;`);
    await sleep(1000);
    const started = Date.now();
    const got = await lock(c.one, w, "bold", bold); // Sent in time, served too late.
    await holder;
    expect(Date.now() - started).toBeGreaterThan(1500);
    expect(got).toMatch(/^(too_late|closed)$/);
    expect(sql(`select count(*) from public.locks where weekend_id = ${w};`)).toBe("0");
  });

  it("follows a moved session until it closes, and never reopens", async () => {
    const w = makeWeekend();
    const before = (await category(c.one, w, "quali_top5")).deadlineAt;
    move(w, "qualifying", "20 days");
    const moved = await category(c.one, w, "quali_top5");
    expect(Date.parse(moved.deadlineAt)).toBeGreaterThan(Date.parse(before));
    expect(moved.closedAt).toBeNull();

    move(w, "qualifying", "-1 minute");
    const closed = await category(c.one, w, "quali_top5");
    expect(closed).toMatchObject({ revealed: true, closedAt: expect.any(String) });
    move(w, "qualifying", "20 days");
    expect(await category(c.one, w, "quali_top5")).toMatchObject(
      { deadlineAt: closed.deadlineAt, closedAt: closed.closedAt });
    expect(await lock(c.one, w, "quali_top5", { driverIds: TOP5 })).toBe("closed");
  });

  it("closes a passed deadline before applying a later move that cron had not seen", async () => {
    const w = makeWeekend();
    sql(`update public.category_state set deadline_at = clock_timestamp() - interval '1 second'
      where weekend_id = ${w} and category = 'quali_top5';`);
    move(w, "qualifying", "20 days");
    expect((await category(c.one, w, "quali_top5")).closedAt).not.toBeNull();
  });

  const later = (ms: number) => new Date(Date.now() + ms).toISOString();
  const HOUR = 3_600_000;
  const set = (w: number, kind: string, startsAt: string | null, cancelled: boolean | null = null) =>
    outcome(c.one, "admin_set_session", { p_weekend: w, p_kind: kind, p_starts_at: startsAt, p_cancelled: cancelled });
  const deadline = async (w: number, name = "race_top5") => Date.parse((await category(c.two, w, name)).deadlineAt);

  it("lets an admin time bring a deadline forward, never push it back", async () => {
    const w = makeWeekend();
    const calendar = await deadline(w);
    expect(await set(w, "race", later(90 * 24 * HOUR))).toBe("ok");
    expect(await deadline(w)).toBe(calendar);
    const soon = later(2 * HOUR);
    expect(await set(w, "race", soon)).toBe("ok");
    expect(await deadline(w)).toBe(Date.parse(soon));
    expect((await weekend(c.two, w)).sessions.find((s) => s.kind === "race")!.startsAt.slice(0, 19)).toBe(soon.slice(0, 19));
    move(w, "race", "30 days"); // A postponement from the calendar does not undo the admin's earlier time.
    expect(await deadline(w)).toBe(Date.parse(soon));
  });

  it("does not let the admin shut the other player out", async () => {
    const w = makeWeekend();
    for (const at of [later(30 * 60_000), "2020-01-01T00:00:00Z"]) expect(await set(w, "race", at)).toBe("too_late");
    for (const at of ["infinity", "-infinity"]) expect(await set(w, "race", at)).toBe("invalid_pick");
    expect((await category(c.two, w, "race_top5")).closedAt).toBeNull();

    // Cancelled, then restored just before the start.
    expect(await set(w, "race", null, true)).toBe("ok");
    sql(`update public.sessions set starts_at = now() + interval '20 minutes' where weekend_id = ${w} and kind = 'race';`);
    expect(await set(w, "race", null, false)).toBe("too_late");
    // Or after it closed.
    move(w, "race", "-1 minute");
    expect(await set(w, "race", null, false)).toBe("closed");
  });

  it("refuses to cancel a session that has results", async () => {
    const w = makeWeekend();
    move(w, "race", "-3 hours");
    await c.one.rpc("admin_override_result", { p_weekend: w, p_kind: "race", p_reason: "by hand",
      p_rows: [{ driverId: "leclerc", constructorId: "ferrari", position: 1, grid: 1, status: "finished" }] });
    expect(await set(w, "race", null, true)).toBe("closed");
  });

  it("keeps the title deadline when round 1's sessions are cancelled one by one", async () => {
    const first = makeWeekend({ season: 2096 });
    makeWeekend({ season: 2096 });
    const title = () => sql("select deadline_at from public.season_state where season = 2096;");
    const before = title();
    for (const kind of ["sprint", "qualifying", "race"]) {
      expect(await set(first, kind, null, true)).toBe("ok");
      expect(title(), kind).toBe(before);
    }
  });

  it("voids a cancelled session, before and after it closes", async () => {
    const w = makeWeekend();
    const cancel = (kind: string) =>
      outcome(c.one, "admin_set_session", { p_weekend: w, p_kind: kind, p_starts_at: null, p_cancelled: true });
    expect(await cancel("qualifying")).toBe("ok");
    expect(await category(c.one, w, "quali_top5")).toMatchObject({ voided: true, closedAt: null });
    expect(await lock(c.one, w, "quali_top5", { driverIds: TOP5 })).toBe("voided");

    expect(await lock(c.one, w, "sprint_top3", { driverIds: TOP5.slice(0, 3) })).toBe("ok");
    move(w, "sprint", "-1 minute");
    const closed = await category(c.two, w, "sprint_top3");
    expect(await cancel("sprint")).toBe("ok");
    expect(await category(c.two, w, "sprint_top3")).toMatchObject(
      { voided: true, closedAt: closed.closedAt, revealed: true });

    expect(await cancel("race")).toBe("ok");
    await refuses(c.one, "pwhat_start", { p_weekend: w }, "voided");
  });
});

describe("simultaneous locks", () => {
  it("lets both players in, and both then see both", async () => {
    const w = makeWeekend();
    for (let i = 0; i < 15; i++) {
      clearPicks(w);
      expect(await Promise.all([
        lock(c.one, w, "bold", { text: "from one" }),
        lock(c.two, w, "bold", { text: "from two" }),
      ])).toEqual(["ok", "ok"]);
      for (const client of [c.one, c.two]) {
        const cat = await category(client, w, "bold");
        expect(cat.revealed).toBe(true);
        expect(Object.keys(cat.picks).sort()).toEqual([ONE, TWO]);
      }
    }
  }, 60000);

  it("keeps one of a double tap", async () => {
    const w = makeWeekend();
    for (let i = 0; i < 15; i++) {
      clearPicks(w);
      const got = await Promise.all([1, 2, 3].map((n) => lock(c.one, w, "bold", { text: `tap ${n}` })));
      expect(got.sort()).toEqual(["already_locked", "already_locked", "ok"]);
    }
  }, 60000);
});

describe("double weekend", () => {
  let a: number;
  let b: number;
  const double = (w: number, on = true, client = c.one) => outcome(client, "set_double", { p_weekend: w, p_on: on });
  const doubled = async (w: number) => (await weekend(c.two, w)).doubledBy;

  beforeEach(() => {
    sql("delete from public.double_weekends where season = 2099;");
    a = makeWeekend();
    b = makeWeekend();
  });

  it("can move and be removed while nothing is locked", async () => {
    expect(await double(a)).toBe("ok");
    expect(await double(a)).toBe("ok");
    expect(await doubled(a)).toEqual([ONE]);
    expect(await double(b)).toBe("ok");
    expect(await doubled(a)).toEqual([]);
    expect(await double(a, false)).toBe("ok");
    expect(await doubled(b)).toEqual([ONE]);
    expect(await double(b, false)).toBe("ok");
    expect(await doubled(b)).toEqual([]);
  });

  it("cannot be moved or removed after a reveal", async () => {
    expect(await double(a)).toBe("ok");
    expect(await lock(c.one, a, "bold", bold)).toBe("ok");
    expect(await lock(c.two, a, "bold", bold)).toBe("ok");
    expect(await double(b)).toBe("double_locked");
    expect(await double(a, false)).toBe("double_locked");
    expect(await doubled(a)).toEqual([ONE]);
  });

  it("cannot be put on a weekend after locking there, P-What included", async () => {
    expect(await lock(c.one, a, "bold", bold)).toBe("ok");
    expect(await double(a)).toBe("double_locked");
    await pwhatStart(c.one, b);
    expect(await double(b)).toBe("double_locked");
    expect(await double(b, true, c.two)).toBe("ok");
  });

  it("is fixed once the first deadline passes, unless the weekend is cancelled", async () => {
    expect(await double(a)).toBe("ok");
    move(a, "sprint", "-1 minute");
    expect(await double(b)).toBe("double_locked");
    expect(await double(a, false)).toBe("double_locked");
    expect(await double(a, true, c.two)).toBe("too_late");
    sql(`update public.weekends set cancelled = true where id = ${a}; select private.refresh_deadlines();`);
    expect(await double(a, true, c.two)).toBe("voided");
    expect(await double(b)).toBe("ok");
    expect(await doubled(b)).toEqual([ONE]);
  });

  const cancelAll = async (w: number) => {
    for (const p_kind of ["sprint", "qualifying", "race"]) {
      expect(await outcome(c.one, "admin_set_session", { p_weekend: w, p_kind, p_starts_at: null, p_cancelled: true })).toBe("ok");
    }
  };

  it("comes back when every session is cancelled by hand", async () => {
    expect(await double(a, true, c.two)).toBe("ok");
    expect(await lock(c.two, a, "bold", bold)).toBe("ok");
    await cancelAll(a);
    expect(await double(a)).toBe("voided");
    expect(await double(b, true, c.two)).toBe("ok");
  });

  it("does not come back while a shown pick could still be restored", async () => {
    expect(await double(a)).toBe("ok");
    expect(await lock(c.one, a, "bold", bold)).toBe("ok");
    expect(await lock(c.two, a, "bold", bold)).toBe("ok");
    await cancelAll(a);
    expect(await double(b)).toBe("double_locked");
  });

  it("survives moving and locking at the same moment", async () => {
    for (let i = 0; i < 10; i++) {
      clearPicks(a);
      clearPicks(b);
      sql("delete from public.double_weekends where season = 2099;");
      expect(await double(a)).toBe("ok");
      const [moved, locked] = await Promise.all([double(b), lock(c.one, a, "bold", bold)]);
      expect(locked).toBe("ok");
      expect(["ok", "double_locked"]).toContain(moved);
      expect(await doubled(moved === "ok" ? b : a)).toEqual([ONE]);
    }
  }, 60000);
});
