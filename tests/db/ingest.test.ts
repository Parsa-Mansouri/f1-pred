/** Ingestion's functions, the run queue and the admin tools. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bundle, clients, lock, makeWeekend, move, outcome, refuses, resultRows, rpc, sql, vote, weekend, wipe, TOP5,
} from "./helpers";

let c: Awaited<ReturnType<typeof clients>>;
beforeAll(async () => {
  wipe();
  c = await clients();
});
afterAll(wipe);

const save = (w: number, rows: object[], final = false, kind = "race") =>
  outcome(c.service, "ingest_save_results",
    { p_weekend: w, p_kind: kind, p_rows: rows, p_source: "openf1", p_final: final });
const override = (w: number, rows: object[]) =>
  outcome(c.one, "admin_override_result", { p_weekend: w, p_kind: "race", p_rows: rows, p_reason: "stewards" });
const race = async (w: number) => {
  const x = await weekend(c.one, w);
  return { session: x.sessions.find((s) => s.kind === "race")!, rows: x.results.race!, verdicts: x.verdicts };
};
/** A weekend whose race has started, so an admin may enter its result. */
const started = () => {
  const w = makeWeekend();
  move(w, "race", "-3 hours");
  return w;
};
const row = (driverId: string, position: number | null, status = "finished", constructorId = "ferrari") =>
  ({ driverId, constructorId, position, grid: 1, status });

describe("results", () => {
  it("saves, flags corrections and returns ResultRows", async () => {
    const w = makeWeekend();
    const rows = resultRows();
    expect(await save(w, rows)).toBe("ok");
    let got = await race(w);
    expect(got.session).toMatchObject({ resultsState: "provisional", resultsChangedAt: null });
    expect(got.rows).toEqual(rows.map((r) => ({ ...r, overridden: false })));
    expect(got.verdicts.map((v) => v.status)).toEqual(["voting", "voting"]);

    await save(w, rows, true);
    expect((await race(w)).session).toMatchObject({ resultsState: "final", resultsChangedAt: null });
    // A swap, which the deferred unique constraint has to allow.
    const swapped = resultRows(["hamilton", "leclerc", "norris", "piastri", "russell"]);
    expect(await save(w, swapped, true)).toBe("ok");
    got = await race(w);
    expect(got.session.resultsChangedAt).not.toBeNull();
    expect(got.rows[0].driverId).toBe("hamilton");
  });

  it("keeps qualifying times and nulls", async () => {
    const w = makeWeekend();
    const rows = [{ ...resultRows()[0], grid: null, gapSeconds: null, qualifyingTimes: [80.5, 79.25, null] }];
    expect(await save(w, rows, false, "qualifying")).toBe("ok");
    const got = (await weekend(c.one, w)).results;
    expect(got.qualifying).toEqual([{ ...rows[0], overridden: false }]);
    expect((await weekend(c.one, w)).verdicts[0].status).toBe("waiting");
  });

  it("rejects what would damage a saved result", async () => {
    const w = makeWeekend();
    expect(await save(w, [])).toBe("invalid_pick");
    expect(await save(w, [{ ...resultRows()[0], driverId: "stranger" }])).toBe("unknown_driver");
    expect(await save(w, [resultRows()[0], { ...resultRows()[1], position: 1 }])).toBe("duplicate_position");
  });

  it("keeps overrides over later saves and flags a clash", async () => {
    const w = started();
    await save(w, resultRows());
    expect(await override(w, [row("leclerc", 2)])).toBe("duplicate_position");
    expect(await override(w, [row("leclerc", null, "dsq"), row("hamilton", 1)])).toBe("ok");
    let got = await race(w);
    expect(got.session).toMatchObject({ resultsState: "provisional", resultsChangedAt: expect.any(String) });
    expect(got.rows.find((r) => r.driverId === "leclerc")).toMatchObject(
      { position: null, status: "dsq", overridden: true, laps: 57, points: 25 });

    expect(await save(w, resultRows(), true)).toBe("ok");
    got = await race(w);
    expect(got.session.resultsState).toBe("final");
    expect(got.rows[0]).toMatchObject({ driverId: "hamilton", position: 1, overridden: true });

    // The new classification puts Norris where the override put Hamilton.
    expect(await save(w, resultRows(["norris", "hamilton", "leclerc"]), true)).toBe("ok");
    expect((await race(w)).session.resultsState).toBe("needs_attention");
    // Clearing Hamilton's override removes the clash.
    await rpc(c.one, "admin_clear_override", { p_weekend: w, p_kind: "race", p_driver: "hamilton" });
    expect((await race(w)).session.resultsState).toBe("provisional");
    await refuses(c.one, "admin_clear_override", { p_weekend: w, p_kind: "race", p_driver: "hamilton" }, "invalid_pick");
    const { data } = await c.two.from("audit_log").select("action").eq("weekend_id", w).order("id");
    expect(data!.map((a) => a.action)).toEqual(["override_result", "clear_override"]);
  });

  it("refuses an override before the session starts, and never opens voting without results", async () => {
    const w = makeWeekend();
    expect(await override(w, [row("leclerc", 1)])).toBe("not_started");
    expect((await weekend(c.one, w)).verdicts[0].status).toBe("waiting");
    move(w, "race", "-3 hours");
    expect(await override(w, [row("leclerc", 1)])).toBe("ok");
    await rpc(c.one, "admin_clear_override", { p_weekend: w, p_kind: "race", p_driver: "leclerc" });
    expect((await weekend(c.one, w)).verdicts[0].status).toBe("waiting");
    expect(await vote(c.one, w, "flop", { type: "nobody" })).toBe("no_results");
  });

  it("lets an admin complete a weekend by hand", async () => {
    const w = started();
    expect(await override(w, [row("leclerc", 1), row("hamilton", 1)])).toBe("duplicate_position");
    expect(await override(w, [row("stranger", 1)])).toBe("unknown_driver");
    expect(await override(w, [row("leclerc", 1, "dns")])).toBe("invalid_pick");
    expect(await override(w, [row("leclerc", 1), row("hamilton", 2)])).toBe("ok");
    let got = await race(w);
    expect(got.session).toMatchObject({ resultsState: "pending", resultsChangedAt: expect.any(String) });
    expect(got.verdicts[0].status).toBe("voting");
    expect(got.rows[0]).toMatchObject({ overridden: true, laps: null, points: 0 });
    // Final once every entrant has a row.
    const rest = (await weekend(c.one, w)).entries
      .filter((e) => !["leclerc", "hamilton"].includes(e.driverId))
      .map((e) => row(e.driverId, null, "dnf", e.constructorId));
    expect(await override(w, rest)).toBe("ok");
    got = await race(w);
    expect(got.session.resultsState).toBe("final");
  });

  it("replaces evidence and returns EvidenceRows", async () => {
    const w = makeWeekend();
    const evidence = [{
      driverId: "leclerc",
      incidents: [{ lap: null, text: "noted", kind: "incident" }],
      radio: [{ at: "2099-01-01T00:00:00Z", url: "https://example.test/a.mp3" }],
      pits: [{ lap: 3, laneSeconds: 22.1, stopSeconds: null }],
      stints: [{ compound: "SOFT", lapStart: 1, lapEnd: 3, ageAtStart: 0 }],
    }];
    for (let i = 0; i < 2; i++) {
      await rpc(c.service, "ingest_save_evidence", { p_weekend: w, p_kind: "race", p_rows: evidence });
    }
    expect(await rpc(c.two, "get_evidence", { p_weekend: w, p_kind: "race" })).toEqual(evidence);
    expect(await rpc(c.two, "get_evidence", { p_weekend: w, p_kind: "sprint" })).toEqual([]);

    // Missing and null keys keep what is stored, as do drivers left out.
    await rpc(c.service, "ingest_save_evidence", { p_weekend: w, p_kind: "race", p_rows: [
      { driverId: "leclerc", radio: [], pits: null },
      { driverId: "albon" },
    ] });
    const empty = { incidents: [], radio: [], pits: [], stints: [] };
    expect(await rpc(c.two, "get_evidence", { p_weekend: w, p_kind: "race" }))
      .toEqual([{ driverId: "albon", ...empty }, { ...evidence[0], radio: [] }]);
    await rpc(c.service, "ingest_save_evidence", { p_weekend: w, p_kind: "race", p_rows: [{ driverId: "albon" }] });
    expect(await rpc(c.two, "get_evidence", { p_weekend: w, p_kind: "race" })).toHaveLength(2);
  });
});

describe("admin tools", () => {
  it("adds, replaces and removes drivers", async () => {
    const w = makeWeekend();
    await rpc(c.one, "admin_add_driver", { p_id: "test_sub", p_code: "SUB", p_first: "Sub", p_last: "Stitute" });
    const entry = (driver: string, car: number) =>
      outcome(c.one, "admin_set_entry", { p_weekend: w, p_driver: driver, p_constructor: "ferrari", p_car_number: car });
    const remove = (driver: string) => outcome(c.one, "admin_remove_entry", { p_weekend: w, p_driver: driver });
    expect(await entry("test_sub", 16)).toBe("invalid_pick"); // Leclerc still has the number.
    expect(await lock(c.two, w, "race_top5", { driverIds: TOP5 })).toBe("ok");
    expect(await remove("leclerc")).toBe("ok");
    expect(await remove("leclerc")).toBe("invalid_pick");
    expect(await entry("test_sub", 16)).toBe("ok");
    const entries = (await weekend(c.two, w)).entries;
    expect(entries.find((e) => e.driverId === "leclerc")).toBeUndefined();
    expect(entries.find((e) => e.driverId === "test_sub")).toMatchObject({ constructorId: "ferrari", carNumber: 16 });
    // The pick naming him stands.
    expect((await weekend(c.two, w)).categories.find((x) => x.category === "race_top5")!.lockedBy).toHaveLength(1);

    move(w, "race", "-3 hours");
    await save(w, resultRows(["hamilton"]));
    expect(await remove("hamilton")).toBe("invalid_pick");
    await override(w, [row("test_sub", 2)]);
    expect(await remove("test_sub")).toBe("invalid_pick");
    const { data } = await c.two.from("audit_log").select("detail").eq("weekend_id", w).eq("action", "remove_entry");
    expect(data).toEqual([{ detail: { driverId: "leclerc", constructorId: "ferrari", carNumber: 16 } }]);
  });

  it("sets champions", async () => {
    makeWeekend({ season: 2097 });
    await rpc(c.one, "admin_set_champions", { p_season: 2097, p_driver: "leclerc", p_constructor: "ferrari" });
    expect((await bundle(c.two, 2097)).title).toMatchObject(
      { championDriverId: "leclerc", championConstructorId: "ferrari" });
  });
});

describe("run queue", () => {
  const claim = () => rpc<Record<string, unknown> | null>(c.service, "ingest_claim");
  const mine = (ws: number) => sql(`select string_agg(id::text, ',' order by id) from public.ingest_runs
    where weekend_id = ${ws};`).split(",").map(Number);
  const finish = (id: number, status: string, next: string | null = null) =>
    rpc(c.service, "ingest_finish", { p_id: id, p_status: status, p_message: "test", p_next: next });

  it("hands each due run to one claimer, and again after its lease", async () => {
    const w = makeWeekend();
    for (const kind of ["sprint", "qualifying", "race"]) await rpc(c.one, "admin_requeue", { p_weekend: w, p_kind: kind });
    sql(`update public.ingest_runs set next_attempt_at = '2000-01-01' where weekend_id = ${w};`);
    const ids = mine(w);
    expect(ids).toHaveLength(9);
    const got = (await Promise.all(Array.from({ length: 14 }, claim))).filter((r) => r !== null);
    const claimed = got.filter((r) => r.weekendId === w).map((r) => r.id as number);
    expect(claimed.sort((a, b) => a - b)).toEqual(ids);
    expect(Object.keys(got.find((r) => r.weekendId === w)!).sort()).toEqual(["attempts", "endsAt", "gridSessionKey",
      "id", "job", "kind", "round", "season", "sessionKey", "startsAt", "weekendId"]);
    expect((await claim())?.weekendId).not.toBe(w);

    sql(`update public.ingest_runs set lease_until = now() - interval '1 second' where id = ${ids[0]};`);
    expect(await claim()).toMatchObject({ id: ids[0], attempts: 2 });
    for (const id of ids) await finish(id, "done");
    expect((await claim())?.weekendId).not.toBe(w);

    await finish(ids[0], "retry", "2001-01-01T00:00:00Z");
    expect(await claim()).toMatchObject({ id: ids[0], attempts: 3 });
    await finish(ids[0], "needs_attention");
    expect((await weekend(c.one, w)).sessions.find((s) => s.kind === "sprint")!.resultsState).toBe("needs_attention");
  });
});

describe("calendar sync", () => {
  const key = 9_000_000 + Math.floor(Math.random() * 500_000);
  const day = (n: number) => new Date(Date.UTC(2097, 2, n, 12)).toISOString();
  const meeting = (n: number, round: number, raceDay: number, cancelled = false) => ({
    meetingKey: key + n, round, name: `GP ${n}`, location: "Here", hasSprint: false, cancelled: false,
    sessions: [{ kind: "race", startsAt: day(raceDay), endsAt: day(raceDay).replace("T12", "T14"), cancelled,
      sessionKey: key + n, gridSessionKey: null }],
  });
  const sync = (list: object[]) => rpc(c.service, "ingest_sync_calendar", { p_season: 2097, p_weekends: list });
  const id = (n: number) => Number(sql(`select id from public.weekends where openf1_meeting_key = ${key + n};`));
  const runs = (w: number) => sql(`select string_agg(job || '@' ||
      to_char(next_attempt_at at time zone 'utc', 'DD HH24:MI'), ',' order by job)
    from public.ingest_runs where weekend_id = ${w};`);

  it("upserts, renumbers, queues and never deletes", async () => {
    sql(`
      insert into public.season_entries (season, driver_id, constructor_id, car_number)
      select 2097, driver_id, constructor_id, car_number from public.season_entries where season = 2027
      on conflict do nothing;`);
    // Round numbers must be free: an earlier test used this season.
    await sync([meeting(1, 11, 7), meeting(2, 12, 14)]);
    const a = id(1);
    const b = id(2);
    const first = await bundle(c.one, 2097);
    expect(first.weekends.find((w) => w.id === a)!.entries).toHaveLength(22);
    expect(first.weekends.find((w) => w.id === a)!.categories.map((x) => x.category)).toContain("race_top5");
    expect(runs(a)).toBe("evidence@07 14:35,recheck@08 14:00,results@07 14:35");

    sql(`update public.ingest_runs set attempts = 1 where weekend_id = ${a} and job = 'results';`);
    await sync([meeting(1, 12, 9), meeting(2, 11, 14)]); // Rounds swap, and GP 1 moves.
    expect(runs(a)).toBe("evidence@09 14:35,recheck@10 14:00,results@07 14:35");
    await sync([meeting(1, 12, 9)]); // GP 2 is missing from the payload.
    const rounds = async () => (await bundle(c.one, 2097)).weekends.filter((w) => w.id === a || w.id === b)
      .map((w) => [w.id, w.round]);
    expect(await rounds()).toEqual([[a, 12], [b, 13]]);
    await sync([meeting(1, 12, 9)]); // Stable from then on.
    expect((await rounds())[1][0]).toBe(b);
    // The missing one's old round is taken by another: no clash.
    await sync([meeting(1, 13, 9), meeting(3, 12, 21)]);
    expect(await rounds()).toEqual([[a, 13], [b, 14]]);

    await rpc(c.one, "admin_set_session", { p_weekend: a, p_kind: "race", p_starts_at: null, p_cancelled: true });
    await sync([meeting(1, 13, 9), meeting(3, 12, 21)]);
    expect((await bundle(c.one, 2097)).weekends.find((w) => w.id === a)!.sessions[0].cancelled).toBe(true);
    await refuses(c.service, "ingest_sync_calendar", { p_season: 2097, p_weekends: [
      { ...meeting(4, 20, 25), sessions: [{ kind: "race", startsAt: "infinity", endsAt: null }] },
    ] }, "invalid_pick");
    await refuses(c.service, "ingest_finish", { p_id: 1, p_status: "retry", p_message: "", p_next: "infinity" }, "invalid_pick");

    // A time-only change is not a cancel override: the calendar still decides.
    const c3 = id(3);
    await rpc(c.one, "admin_set_session", { p_weekend: c3, p_kind: "race", p_starts_at: day(20), p_cancelled: false });
    await sync([meeting(1, 13, 9), meeting(3, 12, 21, true)]);
    expect((await bundle(c.one, 2097)).weekends.find((w) => w.id === c3)!.sessions[0].cancelled).toBe(true);
    sql(`delete from public.season_entries where season = 2097;`);
  });

  it("requeues the recheck too, no earlier than a day after the session", async () => {
    const w = makeWeekend();
    const recheck = () => sql(`select (next_attempt_at - clock_timestamp())::text || '|' ||
      extract(epoch from next_attempt_at - clock_timestamp())::int from public.ingest_runs
      where weekend_id = ${w} and job = 'recheck' and kind = 'race';`).split("|")[1];
    await rpc(c.one, "admin_requeue", { p_weekend: w, p_kind: "race" });
    expect(Number(recheck())).toBeGreaterThan(12 * 86400); // Race in 12 days.
    move(w, "race", "-3 days");
    sql(`update public.ingest_runs set status = 'done', attempts = 3 where weekend_id = ${w};`);
    await rpc(c.one, "admin_requeue", { p_weekend: w, p_kind: "race" });
    expect(Math.abs(Number(recheck()))).toBeLessThan(5);
    expect(sql(`select string_agg(job || ':' || status || attempts, ',' order by job) from public.ingest_runs
      where weekend_id = ${w};`)).toBe("evidence:queued0,recheck:queued0,results:queued0");
  });

  it("moves queued runs when an admin moves a session", async () => {
    const w = makeWeekend();
    await rpc(c.one, "admin_set_session", { p_weekend: w, p_kind: "race", p_starts_at: day(20), p_cancelled: null });
    expect(runs(w)).toBe("evidence@20 13:35,recheck@21 13:00,results@20 13:35");
    await rpc(c.one, "admin_set_session", { p_weekend: w, p_kind: "race", p_starts_at: day(22), p_cancelled: null });
    expect(runs(w)).toBe("evidence@22 13:35,recheck@23 13:00,results@22 13:35");
  });
});
