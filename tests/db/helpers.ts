/**
 * Shared setup for the database tests. Players act through the REST API; psql is only for setup
 * and for shifting timestamps, so nothing here has to wait for real time.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { execFile, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import type { PWhatGameState, ResultRow, SeasonBundle, SessionKind, WeekendBundle } from "@/lib/types";

const env = Object.fromEntries(
  readFileSync(fileURLToPath(new URL("../../.env.local", import.meta.url)), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url ?? "")) {
  throw new Error("These tests write data, so they only run against the local database. Check .env.local.");
}
const publishable = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const ONE = "11111111-1111-4111-8111-111111111111";
export const TWO = "22222222-2222-4222-8222-222222222222";

const PSQL = ["exec", "-i", "supabase_db_f1-pred", "psql", "-U", "postgres", "-qAt", "-v", "ON_ERROR_STOP=1"];

export function sql(query: string): string {
  return execFileSync("docker", PSQL, { input: query, encoding: "utf8" }).trim();
}

export function sqlAsync(query: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile("docker", PSQL, (err, stdout) => (err ? reject(err) : resolve(stdout.trim())));
    child.stdin!.end(query);
  });
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- Clients ---------- */

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Tokens are cached between files and reruns, because local sign-ins are rate limited. */
async function signIn(who: "one" | "two" | "outsider"): Promise<SupabaseClient> {
  const cache = join(tmpdir(), `f1-pred-test-${who}.token`);
  let token = "";
  try {
    token = readFileSync(cache, "utf8");
  } catch {}
  const valid =
    token &&
    (await fetch(`${url}/auth/v1/user`, { headers: { apikey: publishable, Authorization: `Bearer ${token}` } })).ok;
  if (!valid) {
    const { data, error } = await createClient(url, publishable, options).auth.signInWithPassword({
      email: `${who}@example.test`,
      password: "local-test-only",
    });
    if (error) throw new Error(`sign in ${who}: ${error.message}`);
    token = data.session.access_token;
    writeFileSync(cache, token);
  }
  return createClient(url, publishable, { accessToken: async () => token });
}

export async function clients() {
  const [one, two, outsider] = await Promise.all([signIn("one"), signIn("two"), signIn("outsider")]);
  return {
    one,
    two,
    outsider,
    anon: createClient(url, publishable, options),
    service: createClient(url, env.SUPABASE_SECRET_KEY, options),
  };
}

/** A raw request, for tricks supabase-js would not send. */
export async function rawRpc(who: "one" | "two", path: string, args: object) {
  const token = readFileSync(join(tmpdir(), `f1-pred-test-${who}.token`), "utf8");
  const res = await fetch(`${url}/rest/v1/rpc/${path}`, {
    method: "POST",
    headers: { apikey: publishable, Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  return { status: res.status, body: await res.text() };
}

/* ---------- Calls ---------- */

export async function rpc<T = unknown>(client: SupabaseClient, name: string, args: object = {}): Promise<T> {
  const { data, error } = await client.rpc(name, args as Record<string, unknown>);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

/** Resolves to "ok" or the error message. */
export async function outcome(client: SupabaseClient, name: string, args: object = {}): Promise<string> {
  const { error } = await client.rpc(name, args as Record<string, unknown>);
  return error ? error.message : "ok";
}

export async function refuses(client: SupabaseClient, name: string, args: object, message: string | RegExp) {
  const got = await outcome(client, name, args);
  if (typeof message === "string") expect(got, name).toBe(message);
  else expect(got, name).toMatch(message);
}

export const bundle = (client: SupabaseClient, season = 2099) =>
  rpc<SeasonBundle>(client, "get_season_bundle", { p_season: season });

export async function weekend(client: SupabaseClient, id: number, season = 2099): Promise<WeekendBundle> {
  return (await bundle(client, season)).weekends.find((w) => w.id === id)!;
}

export async function category(client: SupabaseClient, id: number, name: string) {
  return (await weekend(client, id)).categories.find((c) => c.category === name)!;
}

export const lock = (client: SupabaseClient, w: number, cat: string, pick: object) =>
  outcome(client, "lock_pick", { p_weekend: w, p_category: cat, p_pick: pick });

export const vote = (client: SupabaseClient, w: number, cat: string, v: object, both = false) =>
  outcome(client, "cast_vote", { p_weekend: w, p_category: cat, p_vote: v, p_both_sides: both });

export const pwhatState = (client: SupabaseClient, w: number) =>
  rpc<PWhatGameState>(client, "pwhat_state", { p_weekend: w });
/** As the app does it: start, then read the committed roll. */
export async function pwhatStart(client: SupabaseClient, w: number) {
  await rpc(client, "pwhat_start", { p_weekend: w });
  return pwhatState(client, w);
}
export const pwhatAnswer = (client: SupabaseClient, w: number, roll: number, driver: string) =>
  rpc<PWhatGameState>(client, "pwhat_answer", { p_weekend: w, p_roll: roll, p_driver: driver });

export async function playPWhat(client: SupabaseClient, w: number, drivers: string[]) {
  for (const [i, driver] of drivers.entries()) {
    await pwhatStart(client, w);
    await pwhatAnswer(client, w, i + 1, driver);
  }
}

export const TOP5 = ["leclerc", "hamilton", "norris", "piastri", "russell"];

/* ---------- Fixtures ---------- */

/** A weekend far enough ahead that every category is open. */
export function makeWeekend({ season = 2099, sprint = true } = {}): number {
  const id = Number(
    sql(`insert into public.weekends (season, round, name, location, has_sprint)
      select ${season}, coalesce(max(round), 0) + 1, 'Test GP', 'Testville', ${sprint}
      from public.weekends where season = ${season} returning id;`),
  );
  sql(`begin;
    insert into public.weekend_entries (weekend_id, driver_id, constructor_id, car_number)
    select ${id}, driver_id, constructor_id, car_number from public.season_entries where season = 2027;
    insert into public.sessions (weekend_id, kind, starts_at, ends_at)
    select ${id}, k::public.session_kind, now() + d, now() + d + interval '1 hour'
    from (values ('sprint', interval '10 days'), ('qualifying', interval '11 days'), ('race', interval '12 days'))
      as t (k, d) where ${sprint} or k <> 'sprint';
    commit;`);
  return id;
}

/** Moves a session relative to database time. The trigger does the rest. */
export function move(w: number, kind: SessionKind, offset: string) {
  sql(`update public.sessions set starts_at = clock_timestamp() + interval '${offset}',
    ends_at = clock_timestamp() + interval '${offset}' + interval '1 hour'
    where weekend_id = ${w} and kind = '${kind}';`);
}

export function clearPicks(w: number) {
  sql(`delete from public.rulings where weekend_id = ${w};
    delete from public.picks where weekend_id = ${w};
    delete from public.locks where weekend_id = ${w};
    delete from private.pwhat_attempts where weekend_id = ${w};
    delete from private.pwhat_rolls where weekend_id = ${w};`);
}

/** Removes everything the tests create, so they can be rerun without a reset. */
export function wipe() {
  const ids = "(select id from public.weekends where season between 2096 and 2099)";
  const tables = [
    "public.rulings", "public.votes", "public.vote_state", "public.picks", "public.locks",
    "private.pwhat_attempts", "private.pwhat_rolls", "public.double_weekends", "public.category_state",
    "public.evidence", "public.ingest_runs", "public.results", "public.result_overrides",
    "public.weekend_entries", "public.sessions", "public.audit_log",
  ];
  sql(`begin;
    ${tables.map((t) => `delete from ${t} where weekend_id in ${ids};`).join("\n")}
    delete from public.weekends where season between 2096 and 2099;
    delete from public.season_picks where season between 2096 and 2099;
    delete from public.season_locks where season between 2096 and 2099;
    delete from public.season_state where season between 2096 and 2099;
    delete from public.season_entries where season between 2096 and 2099;
    delete from public.audit_log where detail ->> 'driverId' like 'test_%' or (detail ->> 'season')::int >= 2096;
    delete from public.drivers where id like 'test_%';
    commit;`);
}

export function resultRows(order = ["leclerc", "hamilton", "norris", "piastri", "russell"]): Omit<ResultRow, "overridden">[] {
  const team: Record<string, string> = {
    leclerc: "ferrari", hamilton: "ferrari", norris: "mclaren", piastri: "mclaren", russell: "mercedes",
  };
  return order.map((driverId, i) => ({
    driverId, constructorId: team[driverId], position: i + 1, grid: i + 1, status: "finished",
    laps: 57, gapSeconds: i * 1.5, lapsDown: 0, qualifyingTimes: null, points: 25 - i * 5,
  }));
}
