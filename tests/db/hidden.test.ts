/** Nothing of the other player's may be readable before the reveal, by any route. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ONE, TWO, TOP5, bundle, category, clients, lock, makeWeekend, move, outcome, playPWhat, pwhatState,
  refuses, resultRows, rpc, sql, vote, weekend, wipe,
} from "./helpers";

let c: Awaited<ReturnType<typeof clients>>;
let title: number;

/** Each player's free text is tagged, so a leak of the other's is unmistakable. */
const secret = (player: string) => `SECRET-${player.slice(0, 4)}`;
const PWHAT = ["albon", "alonso", "gasly"];
const secrets: Record<string, number> = {};

async function lockEverything(client: SupabaseClient, player: string, w: number) {
  for (const [cat, pick] of [
    ["sprint_top3", { driverIds: ["stroll", "perez", "bottas"] }],
    ["quali_top5", { driverIds: TOP5 }],
    ["race_top5", { driverIds: TOP5 }],
    ["flop", { target: { type: "other", text: `${secret(player)} flop` } }],
    ["surprise", { target: { type: "driver", driverId: "colapinto" } }],
    ["bold", { text: `${secret(player)} bold` }],
  ] as const) {
    expect(await lock(client, w, cat, pick)).toBe("ok");
  }
  await playPWhat(client, w, PWHAT);
}

beforeAll(async () => {
  wipe();
  c = await clients();
  secrets[ONE] = makeWeekend();
  secrets[TWO] = makeWeekend();
  await lockEverything(c.one, ONE, secrets[ONE]);
  await lockEverything(c.two, TWO, secrets[TWO]);
  title = makeWeekend({ season: 2098 });
}, 60000);
afterAll(wipe);

describe.each([
  ["player two reading player one", ONE, "two"],
  ["player one reading player two", TWO, "one"],
] as const)("%s", (_, owner, viewerName) => {
  const viewer = () => c[viewerName];
  const w = () => secrets[owner];

  it("tables, filters and counts give nothing", async () => {
    for (const q of [
      viewer().from("picks").select("*").eq("weekend_id", w()),
      viewer().from("picks").select("*").eq("player_id", owner).eq("weekend_id", w()),
      viewer().from("picks").select("player_id").contains("driver_ids", ["stroll"]).eq("weekend_id", w()),
      viewer().from("picks").select("player_id").eq("target_driver_id", "colapinto").eq("weekend_id", w()),
      viewer().from("picks").select("player_id").like("body", `%${secret(owner)}%`).eq("weekend_id", w()),
    ]) {
      const { data, error } = await q;
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
    const exact = await viewer().from("picks").select("*", { count: "exact", head: true }).eq("weekend_id", w());
    expect(exact.count).toBe(0);
    // Planner estimates must not differ between a value that is there and one that is not.
    const planned = async (driver: string) =>
      (await viewer().from("picks").select("*", { count: "planned", head: true }).eq("target_driver_id", driver)).count;
    expect(await planned("colapinto")).toBe(await planned("bearman"));
  });

  it("embeds give nothing", async () => {
    for (const q of [
      viewer().from("locks").select("*, picks(*)").eq("weekend_id", w()),
      viewer().from("category_state").select("*, locks(*, picks(*))").eq("weekend_id", w()),
      viewer().from("weekends").select("*, category_state(*, locks(*, picks(*)))").eq("id", w()),
      viewer().from("players").select("*, locks(*, picks(*))").eq("user_id", owner),
      viewer().from("drivers").select("*, picks(*)").eq("id", "colapinto"),
      viewer().from("rulings").select("*, picks(*)").eq("weekend_id", w()),
    ]) {
      const { data, error } = await q;
      expect(error).toBeNull();
      // The viewer's own picks may come back. None of the owner's may.
      expect(JSON.stringify(data)).not.toContain(secret(owner));
      expect(JSON.stringify(data)).not.toMatch(new RegExp(`"player_id":"${owner}"[^}]*"(driver_ids|target_type|body)"`));
      expect(JSON.stringify(data)).not.toMatch(new RegExp(`"(driver_ids|body)":[^}]*"player_id":"${owner}"`));
    }
  });

  it("private tables are not exposed", async () => {
    for (const table of ["pwhat_attempts", "pwhat_rolls"]) {
      expect((await viewer().from(table).select("*")).error).not.toBeNull();
      expect((await viewer().schema("private").from(table).select("*")).error).not.toBeNull();
    }
    for (const fn of ["pwhat_picks", "pwhat_completed", "pwhat_game", "refresh_deadlines"]) {
      await refuses(viewer(), fn, { p_weekend: w() }, /could not find/i);
      expect((await viewer().schema("private").rpc(fn, { p_weekend: w() })).error).not.toBeNull();
    }
  });

  it("the bundle, pwhat_state, evidence and audit log give nothing", async () => {
    const b = await bundle(viewer());
    const mine = b.weekends.find((x) => x.id === w())!;
    for (const cat of mine.categories) {
      expect(cat.revealed).toBe(false);
      expect(cat.lockedBy).toEqual([owner]);
      expect(cat.picks).toEqual({});
    }
    expect(JSON.stringify(b)).not.toContain(secret(owner));
    expect(await pwhatState(viewer(), w())).toMatchObject({ completed: [], live: null, finished: false });
    const { data } = await viewer().from("audit_log").select("*");
    expect(JSON.stringify(data)).not.toContain("SECRET");
  });
});

it("the owner sees their own picks and P-What rolls", async () => {
  const mine = await weekend(c.one, secrets[ONE]);
  for (const cat of mine.categories) expect(Object.keys(cat.picks), cat.category).toEqual([ONE]);
  const rolls = mine.categories.find((x) => x.category === "pwhat")!.picks[ONE];
  expect(rolls).toEqual({
    category: "pwhat",
    rolls: PWHAT.map((driverId, i) => ({ rollNo: i + 1, position: expect.any(Number), driverId })),
  });
});

it("returns the SeasonBundle shape", async () => {
  const b = await bundle(c.one);
  const keys = (o: object) => Object.keys(o).sort();
  expect(keys(b)).toEqual(["constructors", "drivers", "players", "season", "serverNow", "title", "viewerId", "weekends"]);
  expect(b.viewerId).toBe(ONE);
  expect(Date.parse(b.serverNow)).not.toBeNaN();
  expect(b.players[0]).toEqual({ id: ONE, slot: 1, name: "Player One", isAdmin: true });
  const w = b.weekends.find((x) => x.id === secrets[ONE])!;
  expect(keys(w)).toEqual(["cancelled", "categories", "doubledBy", "entries", "hasSprint", "id", "location",
    "name", "results", "round", "rulings", "season", "sessions", "verdicts"]);
  expect(keys(w.sessions[0])).toEqual(["cancelled", "kind", "resultsChangedAt", "resultsState", "startsAt"]);
  expect(keys(w.entries[0])).toEqual(["carNumber", "constructorId", "driverId"]);
  expect(keys(w.categories[0])).toEqual(["category", "closedAt", "deadlineAt", "lockedBy", "picks", "revealed", "voided"]);
  expect(w.categories.map((x) => x.category)).toEqual(
    ["sprint_top3", "quali_top5", "race_top5", "pwhat", "flop", "surprise", "bold"]);
  expect(w.categories[4].picks[ONE]).toEqual({ category: "flop", target: { type: "other", text: `${secret(ONE)} flop` } });
  expect(w.verdicts).toEqual(["flop", "surprise"].map((category) =>
    ({ category, status: "waiting", round: 1, rounds: [], agreed: null })));
  expect(w.results).toEqual({});
  expect(keys(b.title)).toEqual(["championConstructorId", "championDriverId", "closedAt", "deadlineAt",
    "lockedBy", "picks", "revealed"]);
});

it("an outsider and a signed-out visitor get nothing", async () => {
  const w = secrets[ONE];
  for (const table of ["players", "picks", "votes", "locks", "category_state", "weekends", "audit_log",
    "season_picks", "effective_results", "evidence"]) {
    expect((await c.outsider.from(table).select("*")).data, table).toEqual([]);
    expect((await c.anon.from(table).select("*")).error?.code, table).toBe("42501");
  }
  const calls: [string, object][] = [
    ["get_season_bundle", { p_season: 2099 }],
    ["get_evidence", { p_weekend: w, p_kind: "race" }],
    ["lock_pick", { p_weekend: w, p_category: "bold", p_pick: { text: "hello" } }],
    ["pwhat_start", { p_weekend: w }],
    ["pwhat_state", { p_weekend: w }],
    ["pwhat_answer", { p_weekend: w, p_roll: 1, p_driver: "albon" }],
    ["cast_vote", { p_weekend: w, p_category: "flop", p_vote: { type: "nobody" }, p_both_sides: false }],
    ["rule_pick", { p_weekend: w, p_category: "bold", p_came_true: true }],
    ["set_double", { p_weekend: w, p_on: true }],
    ["lock_season_picks", { p_season: 2099, p_driver: "leclerc", p_constructor: "ferrari" }],
    ["admin_requeue", { p_weekend: w, p_kind: "race" }],
  ];
  for (const [fn, args] of calls) {
    await refuses(c.outsider, fn, args, "not_a_player");
    await refuses(c.anon, fn, args, /permission denied/);
  }
});

it("refuses every direct write", async () => {
  const tables: Record<string, string> = {
    players: "slot", constructors: "id", drivers: "id", weekends: "round", sessions: "weekend_id",
    weekend_entries: "weekend_id", category_state: "weekend_id", locks: "weekend_id", picks: "weekend_id",
    vote_state: "weekend_id", votes: "weekend_id", rulings: "weekend_id", double_weekends: "weekend_id",
    season_state: "season", season_locks: "season", season_picks: "season", season_entries: "season",
    results: "weekend_id", result_overrides: "weekend_id", effective_results: "weekend_id",
    evidence: "weekend_id", ingest_runs: "attempts", audit_log: "action",
  };
  for (const client of [c.one, c.two, c.outsider, c.anon]) {
    await Promise.all(Object.entries(tables).map(async ([table, col]) => {
      const value = col === "id" && ["drivers", "constructors"].includes(table) ? "zzz" : -1;
      for (const { error } of [
        await client.from(table).insert({ [col]: value } as never),
        await client.from(table).update({ [col]: value } as never).eq(col, value),
        await client.from(table).delete().eq(col, value),
      ]) {
        expect(error, table).not.toBeNull();
        if (table !== "effective_results") expect(error!.code, table).toBe("42501");
      }
    }));
  }
});

it("keeps ingest functions for the service role and admin ones for the admin", async () => {
  const w = secrets[ONE];
  const ingest: [string, object][] = [
    ["ingest_claim", {}],
    ["ingest_finish", { p_id: 1, p_status: "done", p_message: "", p_next: null }],
    ["ingest_save_results", { p_weekend: w, p_kind: "race", p_rows: [], p_source: "openf1", p_final: false }],
    ["ingest_save_evidence", { p_weekend: w, p_kind: "race", p_rows: [] }],
    ["ingest_sync_calendar", { p_season: 2099, p_weekends: [] }],
  ];
  for (const [fn, args] of ingest) {
    for (const client of [c.one, c.two, c.outsider, c.anon]) await refuses(client, fn, args, /permission denied/);
  }
  const admin: [string, object][] = [
    ["admin_override_result", { p_weekend: w, p_kind: "race", p_rows: [], p_reason: "because" }],
    ["admin_clear_override", { p_weekend: w, p_kind: "race", p_driver: "albon" }],
    ["admin_set_session", { p_weekend: w, p_kind: "race", p_starts_at: null, p_cancelled: true }],
    ["admin_add_driver", { p_id: "test_x", p_code: "TXX", p_first: "a", p_last: "b" }],
    ["admin_set_entry", { p_weekend: w, p_driver: "albon", p_constructor: "haas", p_car_number: 99 }],
    ["admin_remove_entry", { p_weekend: w, p_driver: "albon" }],
    ["admin_set_champions", { p_season: 2099, p_driver: "leclerc", p_constructor: "ferrari" }],
    ["admin_requeue", { p_weekend: w, p_kind: "race" }],
  ];
  for (const [fn, args] of admin) await refuses(c.two, fn, args, "not_admin");
});

it("reveals a category to both after the second lock, and only that one", async () => {
  const w = secrets[ONE];
  expect(await lock(c.two, w, "bold", { text: "my own bold" })).toBe("ok");
  for (const client of [c.one, c.two]) {
    const bold = await category(client, w, "bold");
    expect(bold.revealed).toBe(true);
    expect(bold.picks[ONE]).toEqual({ category: "bold", text: `${secret(ONE)} bold` });
    expect(bold.picks[TWO]).toEqual({ category: "bold", text: "my own bold" });
    const flop = await category(client, w, "flop");
    expect(flop.revealed).toBe(false);
  }
  expect((await category(c.two, w, "flop")).picks).toEqual({});
});

it("reveals to the other player once the deadline closes the category", async () => {
  const w = secrets[TWO];
  move(w, "race", "-1 minute");
  for (const name of ["race_top5", "flop", "pwhat"]) {
    const cat = await category(c.one, w, name);
    expect(cat.closedAt).not.toBeNull();
    expect(cat.revealed).toBe(true);
    expect(Object.keys(cat.picks)).toEqual([TWO]);
  }
  expect((await category(c.one, w, "quali_top5")).picks).toEqual({});
});

it("hides a vote until both have voted, by every route", async () => {
  const w = secrets[TWO];
  await rpc(c.service, "ingest_save_results",
    { p_weekend: w, p_kind: "race", p_rows: resultRows(), p_source: "openf1", p_final: false });
  for (const [voter, other, voterId] of [[c.one, c.two, ONE], [c.two, c.one, TWO]] as const) {
    sql(`delete from public.votes where weekend_id = ${w};`);
    expect(await vote(voter, w, "flop", { type: "driver", driverId: "bearman" })).toBe("ok");
    for (const q of [
      other.from("votes").select("*").eq("weekend_id", w),
      other.from("votes").select("player_id").eq("target_driver_id", "bearman").eq("weekend_id", w),
    ]) expect((await q).data).toEqual([]);
    expect((await other.from("votes").select("*", { count: "exact", head: true }).eq("weekend_id", w)).count).toBe(0);
    const planned = async (d: string) =>
      (await other.from("votes").select("*", { count: "planned", head: true }).eq("target_driver_id", d)).count;
    expect(await planned("bearman")).toBe(await planned("albon"));
    for (const q of [
      other.from("vote_state").select("*, votes(*)").eq("weekend_id", w),
      other.from("drivers").select("*, votes(*)").eq("id", "bearman"),
    ]) expect(JSON.stringify((await q).data)).not.toContain("target_type");
    const flop = (await weekend(other, w)).verdicts[0];
    expect(flop).toMatchObject({ status: "voting", agreed: null, rounds: [{ round: 1, votes: {}, votedBy: [voterId] }] });
    expect(JSON.stringify((await other.from("audit_log").select("*")).data)).not.toContain("bearman");
  }
});

it("hides a title pick until both have locked or it closes", async () => {
  expect(await outcome(c.one, "lock_season_picks",
    { p_season: 2098, p_driver: "colapinto", p_constructor: "cadillac" })).toBe("ok");
  expect((await c.two.from("season_picks").select("*").eq("season", 2098)).data).toEqual([]);
  expect((await c.two.from("season_picks").select("*", { count: "exact", head: true }).eq("season", 2098)).count).toBe(0);
  const embedded = await c.two.from("season_locks").select("*, season_picks(*)").eq("season", 2098);
  expect(JSON.stringify(embedded.data)).not.toContain("colapinto");
  const planned = async (d: string) =>
    (await c.two.from("season_picks").select("*", { count: "planned", head: true }).eq("driver_id", d)).count;
  expect(await planned("colapinto")).toBe(await planned("albon"));
  expect((await bundle(c.two, 2098)).title).toMatchObject({ revealed: false, lockedBy: [ONE], picks: {} });
  expect((await c.outsider.from("season_picks").select("*")).data).toEqual([]);

  await refuses(c.one, "lock_season_picks", { p_season: 2098, p_driver: "albon", p_constructor: "haas" }, "already_locked");
  await refuses(c.two, "lock_season_picks", { p_season: 2098, p_driver: "nobody", p_constructor: "haas" }, "invalid_pick");
  await refuses(c.two, "lock_season_picks", { p_season: 2096, p_driver: "albon", p_constructor: "haas" }, "closed");

  // Missed deadline: player one's pick opens up, and nobody can lock any more.
  move(title, "sprint", "-1 minute");
  expect((await bundle(c.two, 2098)).title).toMatchObject({
    revealed: true, picks: { [ONE]: { driverId: "colapinto", constructorId: "cadillac" } },
  });
  await refuses(c.two, "lock_season_picks", { p_season: 2098, p_driver: "albon", p_constructor: "haas" }, "closed");
});
