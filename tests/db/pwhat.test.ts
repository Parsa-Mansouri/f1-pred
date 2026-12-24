/** The P-What clock and its three rolls. Time is shifted with psql instead of waited for. */
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  ONE, TWO, category, clearPicks, clients, makeWeekend, playPWhat, pwhatAnswer, pwhatStart, pwhatState,
  rawRpc, refuses, rpc, sleep, sql, sqlAsync, wipe,
} from "./helpers";

let c: Awaited<ReturnType<typeof clients>>;
beforeAll(async () => {
  wipe();
  c = await clients();
});
afterAll(wipe);

/** Puts the player's newest roll's expiry this far from now. */
function expire(w: number, player: string, offset: string) {
  sql(`update private.pwhat_attempts a set expires_at = clock_timestamp() + interval '${offset}',
      started_at = clock_timestamp() + interval '${offset}' - interval '6 seconds'
    where a.weekend_id = ${w} and a.player_id = '${player}' and a.roll_no =
      (select max(roll_no) from private.pwhat_attempts where weekend_id = ${w} and player_id = '${player}');`);
}

const lockedBy = async (w: number) => (await category(c.one, w, "pwhat")).lockedBy;
const moveRaceIntoPast = (w: number) =>
  sql(`update public.sessions set starts_at = now() - interval '1 minute' where weekend_id = ${w} and kind = 'race';`);

it("gives six seconds, and a refresh changes nothing", async () => {
  const w = makeWeekend();
  const first = await pwhatStart(c.one, w);
  expect(first).toMatchObject({ completed: [], finished: false, live: { rollNo: 1 } });
  const live = first.live!;
  expect(Date.parse(live.answerBy) - Date.parse(live.startedAt)).toBe(6000);
  expect(live.position).toBeGreaterThanOrEqual(1);
  expect(live.position).toBeLessThanOrEqual(18);
  expect((await pwhatStart(c.one, w)).live).toEqual(live);
  expect((await pwhatState(c.one, w)).live).toEqual(live);
  expect(await lockedBy(w)).toEqual([]);
});

it("never lets the answer time run past the deadline", async () => {
  const w = makeWeekend();
  sql(`update public.category_state set deadline_at = clock_timestamp() + interval '3 seconds'
    where weekend_id = ${w} and category = 'pwhat';`);
  const { live } = await pwhatStart(c.one, w);
  expect(Date.parse(live!.answerBy)).toBe(Date.parse((await category(c.one, w, "pwhat")).deadlineAt));
});

it("plays three shared positions, each driver once, and locks after the third", async () => {
  const w = makeWeekend();
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 1, p_driver: "albon" }, "not_started");
  await pwhatStart(c.one, w);
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 1, p_driver: "ocon" }, "invalid_pick");
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 2, p_driver: "albon" }, "not_started");
  await pwhatAnswer(c.one, w, 1, "albon");
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 1, p_driver: "gasly" }, "already_locked");
  await pwhatStart(c.one, w);
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 2, p_driver: "albon" }, "driver_used");
  await pwhatAnswer(c.one, w, 2, "gasly");
  expect(await lockedBy(w)).toEqual([]);
  await pwhatStart(c.one, w);
  const done = await pwhatAnswer(c.one, w, 3, "alonso");
  expect(done).toMatchObject({ finished: true, live: null });
  expect(done.completed.map((r) => r.driverId)).toEqual(["albon", "gasly", "alonso"]);
  expect(new Set(done.completed.map((r) => r.position)).size).toBe(3);
  expect(await lockedBy(w)).toEqual([ONE]);
  expect((await pwhatStart(c.one, w)).completed).toEqual(done.completed);

  await playPWhat(c.two, w, ["albon", "gasly", "alonso"]);
  const theirs = await pwhatState(c.two, w);
  expect(theirs.completed.map((r) => r.position)).toEqual(done.completed.map((r) => r.position));
  const cat = await category(c.one, w, "pwhat");
  expect(cat.revealed).toBe(true);
  expect(cat.picks[TWO]).toEqual({ category: "pwhat", rolls: theirs.completed });
});

it("accepts a late answer inside the grace and refuses one beyond it", async () => {
  const w = makeWeekend();
  await pwhatStart(c.one, w);
  expire(w, ONE, "-0.3 seconds");
  expect((await pwhatStart(c.one, w)).live?.rollNo).toBe(1); // Still answerable, so no next roll yet.
  expect((await pwhatAnswer(c.one, w, 1, "albon")).completed[0].driverId).toBe("albon");
  await pwhatStart(c.one, w);
  expire(w, ONE, "-1.6 seconds");
  await refuses(c.one, "pwhat_answer", { p_weekend: w, p_roll: 2, p_driver: "gasly" }, "too_late");
  const state = await pwhatState(c.one, w);
  expect(state.completed[1]).toMatchObject({ rollNo: 2, driverId: null });
  expect((await pwhatStart(c.one, w)).live?.rollNo).toBe(3);
});

it.each(["pwhat_state", "refresh"])("settles an abandoned last roll by %s", async (how) => {
  const w = makeWeekend();
  await playPWhat(c.one, w, ["albon", "gasly"]);
  await pwhatStart(c.one, w);
  expire(w, ONE, "-2 seconds");
  expect(await lockedBy(w)).toEqual([]);
  if (how === "refresh") sql("select private.refresh_deadlines();");
  else expect(await pwhatState(c.one, w)).toMatchObject({ finished: true, live: null });
  expect(await lockedBy(w)).toEqual([ONE]);
});

it("keeps the answered rolls of a partly played game", async () => {
  const w = makeWeekend();
  await playPWhat(c.one, w, ["albon"]);
  expect((await category(c.two, w, "pwhat")).picks).toEqual({});
  moveRaceIntoPast(w);
  const cat = await category(c.two, w, "pwhat");
  expect(cat).toMatchObject({ revealed: true, lockedBy: [] });
  expect(cat.picks[ONE]).toMatchObject({ rolls: [{ rollNo: 1, driverId: "albon" }] });
  await refuses(c.two, "pwhat_start", { p_weekend: w }, "closed");
  expect((await pwhatState(c.two, w)).finished).toBe(true);
});

it("does not close within the grace after the deadline", () => {
  const w = makeWeekend();
  const got = sql(`update public.sessions set starts_at = clock_timestamp() - interval '0.2 seconds'
      where weekend_id = ${w} and kind = 'race';
    select string_agg(category || ':' || (closed_at is not null), ',' order by category)
    from public.category_state where weekend_id = ${w} and category in ('race_top5', 'pwhat');`);
  expect(got).toBe("race_top5:true,pwhat:false");
});

it("reveals nothing while an answer can still arrive, even if the session moves earlier", async () => {
  const w = makeWeekend();
  await playPWhat(c.one, w, ["albon", "gasly", "alonso"]);
  await playPWhat(c.two, w, ["albon", "gasly"]);
  await pwhatStart(c.two, w);
  moveRaceIntoPast(w);
  const hidden = await category(c.two, w, "pwhat");
  expect(hidden).toMatchObject({ revealed: false, closedAt: null });
  expect(Object.keys(hidden.picks)).toEqual([TWO]);
  await pwhatAnswer(c.two, w, 3, "stroll");
  expect((await category(c.two, w, "pwhat")).revealed).toBe(true);
});

it("survives simultaneous starts with one set of positions", async () => {
  const w = makeWeekend();
  for (let i = 0; i < 15; i++) {
    clearPicks(w);
    const [a, b, d] = await Promise.all([pwhatStart(c.one, w), pwhatStart(c.one, w), pwhatStart(c.two, w)]);
    expect(a.live).toEqual(b.live);
    expect(d.live!.position).toBe(a.live!.position);
    expect(sql(`select count(*) || ',' || (select count(*) from private.pwhat_attempts where weekend_id = ${w})
      from private.pwhat_rolls where weekend_id = ${w};`)).toBe("3,2");
  }
}, 60000);

it("takes only one of two simultaneous answers", async () => {
  const w = makeWeekend();
  for (let i = 0; i < 10; i++) {
    clearPicks(w);
    await pwhatStart(c.one, w);
    const got = await Promise.allSettled([pwhatAnswer(c.one, w, 1, "albon"), pwhatAnswer(c.one, w, 1, "gasly")]);
    expect(got.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  }
}, 60000);

/** A bad cast makes the request fail after the response was built, rolling the write back. */
const PEEK = "?select=pgrst_scalar:pgrst_scalar->live->>position::uuid";
const attempts = (w: number) =>
  sql(`select coalesce(string_agg(roll_no || ':' || coalesce(driver_id, '-'), ',' order by roll_no), '')
    from private.pwhat_attempts where weekend_id = ${w};`);

it("never returns a live roll from pwhat_start, so it cannot be read and rolled back", async () => {
  const w = makeWeekend();
  for (const n of [1, 2]) {
    const got = await rawRpc("two", `pwhat_start${PEEK}`, { p_weekend: w });
    expect(got.status, got.body).toBe(200);
    expect(got.body).not.toMatch(/invalid input|[0-9]/);
    expect(attempts(w), `request ${n}`).toBe("1:-");
  }
  expect(await rpc(c.two, "pwhat_start", { p_weekend: w })).toMatchObject({ live: null, completed: [] });
});

it("teaches nothing new through the same trick on pwhat_state or pwhat_answer", async () => {
  const w = makeWeekend();
  const { live } = await pwhatStart(c.two, w);
  // Reading a committed roll may fail, but cannot undo it or restart its clock.
  await rawRpc("two", `pwhat_state${PEEK}`, { p_weekend: w });
  expect((await pwhatState(c.two, w)).live).toEqual(live);

  const answered = await rawRpc("two", `pwhat_answer${PEEK}`, { p_weekend: w, p_roll: 1, p_driver: "albon" });
  expect(answered.status, answered.body).toBe(200);
  expect(attempts(w)).toBe("1:albon");
  await rpc(c.two, "pwhat_start", { p_weekend: w });
  expect(attempts(w)).toBe("1:albon,2:-");
});

it("shows no roll from a start that has not committed", async () => {
  const w = makeWeekend();
  const holder = sqlAsync(`begin;
    select set_config('request.jwt.claims', '{"sub":"${TWO}","role":"authenticated"}', true);
    select public.pwhat_start(${w});
    select pg_sleep(2);
    rollback;`);
  await sleep(800);
  const state = await pwhatState(c.two, w);
  await holder;
  expect(state).toMatchObject({ live: null, completed: [] });
});
