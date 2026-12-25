// LOCAL ONLY. Rebuilds season 2027 with demo data by playing the real 2026 Singapore sprint weekend
// through the real functions: picks, P-What, results, evidence, the next-day recheck and votes.
//   Round 1: finished, with votes and rulings under way.
//   Round 2: qualifying locks in 2 hours, with some picks already in.
//   Later rounds: the real 2027 calendar.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createServer } from "vite";

const env = Object.fromEntries(readFileSync(existsSync(".env.testdb") ? ".env.testdb" : ".env.local", "utf8").split(/\r?\n/).filter(Boolean)
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Demo data is for the local database only");

const sql = (text) => execFileSync("docker",
  ["exec", "-i", "supabase_db_f1-pred", "psql", "-U", "postgres", "-qAt", "-v", "ON_ERROR_STOP=1"],
  { input: text, encoding: "utf8" }).trim();
const fixture = (f) => JSON.parse(readFileSync(`fixtures/${f}.json`, "utf8"));
const assert = (ok, what) => { if (!ok) throw new Error(`Check failed: ${what}`); console.log("ok ", what); };
const HOUR = 3_600_000;

const quiet = { persistSession: false, autoRefreshToken: false };
const connect = (key) => createClient(url, key, { auth: quiet });
async function rpc(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
}
async function player(name) {
  const client = connect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { error } = await client.auth.signInWithPassword({ email: `${name}@example.test`, password: "local-test-only" });
  if (error) throw error;
  return client;
}

const vite = await createServer({
  configFile: false, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom",
  optimizeDeps: { noDiscovery: true }, resolve: { alias: { "@": `${process.cwd().replaceAll("\\", "/")}/src` } },
});
try {
  const load = (f) => vite.ssrLoadModule(`/src/lib/${f}.ts`);
  const [{ toCalendar }, { runOne }, { createIngestDb }, { createOpenF1 }, { createJolpica }, { scoreSeason }] = await Promise.all(
    ["ingest/calendar", "ingest/run", "ingest/db", "ingest/openf1", "ingest/jolpica", "scoring/score"].map(load));

  // ---------- Start clean ----------
  sql(`begin;
    create temp table w as select id from public.weekends where season = 2027;
    ${["public.rulings", "public.picks", "public.votes", "public.vote_state", "private.pwhat_attempts", "private.pwhat_rolls",
      "public.locks", "public.double_weekends", "public.results", "public.result_overrides", "public.evidence",
      "public.ingest_runs", "public.audit_log", "public.category_state", "public.weekend_entries", "public.sessions"]
      .map((t) => `delete from ${t} where weekend_id in (select id from w);`).join("\n")}
    delete from public.weekends where season = 2027;
    delete from public.season_picks where season = 2027;
    delete from public.season_locks where season = 2027;
    update public.season_state set deadline_at = null, closed_at = null, champion_driver_id = null, champion_constructor_id = null where season = 2027;
    commit;`);

  const service = connect(env.SUPABASE_SECRET_KEY);
  const now = Date.now();
  const at = (hours) => new Date(now + hours * HOUR).toISOString();
  const LENGTH = { sprint: 1, qualifying: 1, race: 2 };
  const move = (weekend, hours, keys) => ({
    ...weekend,
    sessions: weekend.sessions.map((s) => ({
      ...s, startsAt: at(hours[s.kind]), endsAt: at(hours[s.kind] + LENGTH[s.kind]), ...(keys?.[s.kind] ?? {}),
    })),
  });
  // Round 1 borrows Singapore 2026's session keys.
  const singapore = {
    sprint: { sessionKey: 11383, gridSessionKey: 11379 },
    qualifying: { sessionKey: 11384, gridSessionKey: null },
    race: { sessionKey: 11388, gridSessionKey: 11384 },
  };
  const calendar = toCalendar(fixture("openf1/meetings-2027"), fixture("openf1/sessions-2027"));
  const sync = (firstHours) => rpc(service, "ingest_sync_calendar", {
    p_season: 2027,
    p_weekends: calendar.map((w) => w.round === 1 ? move(w, firstHours, singapore)
      : w.round === 2 ? move(w, { qualifying: 2, race: 26 }) : w),
  });

  // ---------- Before round 1 ----------
  await sync({ sprint: 1, qualifying: 5, race: 28 });
  const weekendId = (round) => Number(sql(`select id from public.weekends where season = 2027 and round = ${round}`));
  const [r1, r2] = [weekendId(1), weekendId(2)];
  const [one, two] = await Promise.all([player("one"), player("two")]);
  await rpc(one, "admin_remove_entry", { p_weekend: r1, p_driver: "rafael_camara" });
  await rpc(one, "admin_set_entry", { p_weekend: r1, p_driver: "ocon", p_constructor: "haas", p_car_number: 31 });

  const order = fixture("jolpica/results-2026-17").MRData.RaceTable.Races[0].Results.map((r) => r.Driver.driverId);
  const quali = fixture("jolpica/qualifying-2026-17").MRData.RaceTable.Races[0].QualifyingResults.map((r) => r.Driver.driverId);
  const sprint = fixture("jolpica/sprint-2026-17").MRData.RaceTable.Races[0].SprintResults.map((r) => r.Driver.driverId);
  const pick = (client, weekend, category, value) => rpc(client, "lock_pick", { p_weekend: weekend, p_category: category, p_pick: value });
  const driver = (driverId) => ({ target: { type: "driver", driverId } });
  const team = (constructorId) => ({ target: { type: "team", constructorId } });

  await rpc(one, "set_double", { p_weekend: r1, p_on: true });
  await rpc(one, "lock_season_picks", { p_season: 2027, p_driver: "max_verstappen", p_constructor: "mercedes" });
  await rpc(two, "lock_season_picks", { p_season: 2027, p_driver: "antonelli", p_constructor: "mercedes" });
  await pick(one, r1, "sprint_top3", { driverIds: [sprint[0], sprint[2], sprint[1]] });
  await pick(two, r1, "sprint_top3", { driverIds: [sprint[1], sprint[0], sprint[7]] });
  await pick(one, r1, "quali_top5", { driverIds: [quali[0], quali[1], quali[3], quali[2], quali[8]] });
  await pick(two, r1, "quali_top5", { driverIds: [quali[1], quali[0], quali[2], quali[3], quali[4]] });
  await pick(one, r1, "race_top5", { driverIds: order.slice(0, 5) });
  await pick(two, r1, "race_top5", { driverIds: [order[0], order[2], order[1], order[9], order[4]] });
  await pick(one, r1, "flop", driver("leclerc"));
  await pick(two, r1, "flop", { target: { type: "other", text: "Every Mercedes-engined team except Mercedes themselves" } });
  await pick(one, r1, "surprise", team("haas"));
  await pick(two, r1, "surprise", driver("bortoleto"));
  await pick(one, r1, "bold", { text: "Alonso leads a lap and tells the whole world about it on the radio" });
  await pick(two, r1, "bold", { text: "Two safety cars before lap 20" });
  const { data: beforeReveal } = await two.from("picks").select("category").eq("weekend_id", r2);
  assert(beforeReveal.length === 0, "round 2 starts with no visible picks");
  for (const [client, guesses] of [[one, [order[3], order[9], order[15]]], [two, [order[6], order[2], null]]]) {
    for (let roll = 1; roll <= 3; roll++) {
      await rpc(client, "pwhat_start", { p_weekend: r1 });
      const game = await rpc(client, "pwhat_state", { p_weekend: r1 });
      assert(game.live?.rollNo === roll, `P-What roll ${roll} is live`);
      if (guesses[roll - 1]) await rpc(client, "pwhat_answer", { p_weekend: r1, p_roll: roll, p_driver: guesses[roll - 1] });
    }
  }

  // ---------- Round 1 happens ----------
  await sync({ sprint: -50, qualifying: -46, race: -27 });
  sql("select private.refresh_deadlines()");
  const race = { ...fixture("jolpica/races-2026").MRData.RaceTable.Races[0], round: "17", date: at(-27).slice(0, 10), time: at(-27).slice(11, 19) + "Z" };
  const reply = (body) => new Response(JSON.stringify(body), { status: 200 });
  const replay = async (address) => {
    const u = new URL(address);
    if (u.hostname === "api.openf1.org") {
      const file = `openf1/${u.pathname.split("/").pop()}-${u.searchParams.get("session_key")}`;
      return existsSync(`fixtures/${file}.json`) ? reply(fixture(file)) : new Response("[]", { status: 404 });
    }
    const kind = u.pathname.split("/").filter(Boolean).pop();
    return reply(kind === "races" ? { MRData: { RaceTable: { Races: [race] } } } : fixture(`jolpica/${kind}-2026-17`));
  };
  const http = { fetch: replay, sleep: async () => {} };
  const deps = { db: createIngestDb(service), openf1: createOpenF1(http), jolpica: createJolpica(http), now: Date.now };
  const runs = [];
  for (let run; (run = await runOne(deps)); ) {
    runs.push(run);
    if (runs.length > 30) throw new Error("Runs never drain");
  }
  console.log(runs.map((r) => `${r.job}:${r.status}`).join(" "));
  console.log(sql(`select job, kind, status, message from public.ingest_runs where weekend_id = ${r1} and status <> 'done'`) || "no failed runs");
  assert(sql(`select string_agg(results_state::text, ',') from public.sessions where weekend_id = ${r1}`) === "final,final,final", "all three sessions are final");

  // ---------- Verdicts ----------
  const vote = (client, category, target, both = false) =>
    rpc(client, "cast_vote", { p_weekend: r1, p_category: category, p_vote: target, p_both_sides: both });
  await vote(one, "flop", { type: "driver", driverId: "leclerc" });
  await vote(two, "flop", { type: "team", constructorId: "ferrari" }, true);
  await vote(two, "surprise", { type: "driver", driverId: "bortoleto" });
  await rpc(one, "rule_pick", { p_weekend: r1, p_category: "bold", p_came_true: true });

  // ---------- Round 2 is open ----------
  await pick(two, r2, "quali_top5", { driverIds: quali.slice(0, 5) });
  await pick(two, r2, "flop", driver("hamilton"));
  await pick(one, r2, "race_top5", { driverIds: ["antonelli", "max_verstappen", "russell", "norris", "leclerc"] });
  await pick(two, r2, "race_top5", { driverIds: ["antonelli", "russell", "max_verstappen", "piastri", "leclerc"] });

  // ---------- What each player sees ----------
  for (const [name, client] of [["one", one], ["two", two]]) {
    const started = performance.now();
    const bundle = await rpc(client, "get_season_bundle", { p_season: 2027 });
    const took = Math.round(performance.now() - started);
    const [first, second] = bundle.weekends;
    const other = bundle.players.find((p) => p.id !== bundle.viewerId).id;
    const visible = second.categories.filter((c) => c.picks[other]).map((c) => c.category).join();
    assert(visible === "race_top5", `player ${name} sees only the revealed round 2 pick`);
    const score = scoreSeason(bundle);
    const week = score.weekends.find((w) => w.weekendId === first.id);
    console.log(`player ${name}: bundle ${took}ms, ${JSON.stringify(bundle).length} bytes, totals`,
      bundle.players.map((p) => `${p.name} ${score.totals[p.id]}`).join(", "));
    if (name === "one") for (const p of bundle.players)
      console.log(p.name, week.players[p.id].doubled ? "x2" : "", week.players[p.id].lines.map((l) => `${l.category}/${l.item}:${l.points}${l.outcome === "exact" ? "" : l.outcome[0]}`).join(" "));
  }
  console.log("race order", order.slice(0, 20).join(" "));
} finally {
  await vite.close();
}
