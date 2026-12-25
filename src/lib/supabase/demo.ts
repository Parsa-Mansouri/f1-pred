// Development only: `npm run demo` runs the site on made-up results, with no database and no login.
// Everything lives in memory, so restarting the server starts the season again.
import "server-only";
import type { createServerClient } from "@supabase/ssr";
import base from "../../../fixtures/demo/season.json";
import { weekendCategories } from "@/lib/labels";
import {
  CATEGORY_SESSION, type Category, type CategoryState, type Constructor, type Driver, type Entry, type EvidenceRow,
  type PickValue, type PWhatGameState, type PWhatRoll, type ResultRow, type SeasonBundle, type SessionKind,
  type VerdictState, type VoteTarget, type WeekendBundle,
} from "@/lib/types";

type Client = ReturnType<typeof createServerClient>;
type Args = Record<string, unknown>;

const ME = "demo-player-one";
const THEM = "demo-player-two";
const HOUR = 3_600_000;
/** The weekend in progress: everything before it is finished, and its qualifying locks two hours from the start. */
const NOW_ROUND = 9;

/** Repeatable "random" numbers, so the demo looks the same every time. */
function dice(seed: number) {
  let s = seed * 2654435761 >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const entries = base.entries as Entry[];
const PACE = ["norris", "antonelli", "russell", "max_verstappen", "piastri", "leclerc", "hamilton"];
const pace = (id: string) => { const i = PACE.indexOf(id); return i < 0 ? 10 + (entries.findIndex((e) => e.driverId === id) % 12) : i; };
const order = (roll: () => number, spread: number) =>
  entries.map((e) => ({ id: e.driverId, at: pace(e.driverId) + roll() * spread })).sort((a, b) => a.at - b.at).map((d) => d.id);

const teamOf = (id: string) => entries.find((e) => e.driverId === id)!.constructorId;

function classify(kind: SessionKind, roll: () => number, grid: string[]): ResultRow[] {
  const finish = kind === "qualifying" ? grid : order(roll, 9);
  return finish.map((driverId, i) => {
    const out = kind !== "qualifying" && i >= 20;
    const quick = 78 + i * 0.09;
    return {
      driverId, constructorId: teamOf(driverId), position: out ? null : i + 1,
      grid: kind === "qualifying" ? null : grid.indexOf(driverId) + 1, status: out ? "dnf" : "finished",
      laps: out ? 20 + i : kind === "race" ? 57 : kind === "sprint" ? 19 : null,
      gapSeconds: kind === "qualifying" || out ? null : i * 4.317, lapsDown: 0,
      qualifyingTimes: kind === "qualifying" ? [quick + 1.1, i < 16 ? quick + 0.5 : null, i < 10 ? quick : null] : null,
      points: kind === "race" ? [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][i] ?? 0 : 0, overridden: false,
    };
  });
}

const BOLD = [
  "Both Ferraris are out before lap ten", "It rains and somebody wins from outside the top ten", "Red Bull forget to fit a wheel",
  "A rookie leads a lap", "Nobody overtakes for the lead all race", "The safety car comes out three times",
];

function build(): SeasonBundle {
  const start = Date.now();
  const anchor = Date.parse(base.weekends.find((w) => w.round === NOW_ROUND)!.sessions.find((s) => s.kind === "qualifying")!.startsAt);
  const shift = start + 2 * HOUR - anchor;

  const weekends = base.weekends.map((w): WeekendBundle => {
    const roll = dice(w.round);
    const past = w.round < NOW_ROUND;
    const grid = order(roll, 6);
    const kinds: SessionKind[] = w.hasSprint ? ["sprint", "qualifying", "race"] : ["qualifying", "race"];
    const startsAt = (kind: SessionKind) =>
      new Date(Date.parse(w.sessions.find((s) => s.kind === kind)?.startsAt ?? w.sessions[0].startsAt) + shift).toISOString();
    const results = past ? Object.fromEntries(kinds.map((k) => [k, classify(k, roll, grid)])) : {};
    const race = results.race ?? [];
    const loser = race.toSorted((a, b) => (b.position ?? 22) - (b.grid ?? 0) - ((a.position ?? 22) - (a.grid ?? 0)))[0]?.driverId ?? "leclerc";
    const winner = race.toSorted((a, b) => (a.position ?? 22) - (a.grid ?? 0) - ((b.position ?? 22) - (b.grid ?? 0)))[0]?.driverId ?? "bearman";
    const spots = [2 + Math.floor(roll() * 4), 7 + Math.floor(roll() * 5), 13 + Math.floor(roll() * 5)];

    const pick = (category: Category, id: string): PickValue => {
      const guess = order(roll, 5);
      const right = roll() < 0.4;
      switch (category) {
        case "bold": return { category, text: BOLD[(w.round + (id === ME ? 0 : 3)) % BOLD.length] };
        case "flop": return { category, target: { type: "driver", driverId: right ? loser : guess[6] } };
        case "surprise": return { category, target: { type: "driver", driverId: right ? winner : guess[14] } };
        case "pwhat": return { category, rolls: spots.map((position, i) => ({ rollNo: (i + 1) as PWhatRoll["rollNo"], position, driverId: guess[position - 1] })) };
        default: return { category, driverIds: guess.slice(0, category === "sprint_top3" ? 3 : 5) };
      }
    };
    const categories = weekendCategories(w.hasSprint).map((category): CategoryState => {
      const deadlineAt = startsAt(CATEGORY_SESSION[category]);
      const early = w.round === NOW_ROUND;
      const over = Date.parse(deadlineAt) <= start;
      // In the open weekend the other player is ahead, so locking anything shows its reveal straight away.
      const lockedBy = past || over ? [ME, THEM] : early && category !== "bold" ? [THEM] : [];
      const picks = Object.fromEntries(lockedBy.map((id) => [id, pick(category, id)]));
      return { category, deadlineAt, closedAt: over ? deadlineAt : null, voided: false, revealed: past || over, lockedBy, picks };
    });

    const latest = w.round === NOW_ROUND - 1;
    const verdict = (category: "flop" | "surprise", driverId: string): VerdictState => {
      const vote: VoteTarget = { type: "driver", driverId };
      const other: VoteTarget = { type: "driver", driverId: PACE[w.round % PACE.length] };
      if (!past) return { category, status: "waiting", round: 1, rounds: [], agreed: null };
      if (latest && category === "flop") {
        return { category, status: "voting", round: 2, agreed: null, rounds: [{ round: 1, votes: { [ME]: vote, [THEM]: other }, votedBy: [ME, THEM] }] };
      }
      return { category, status: "agreed", round: 1, agreed: vote, rounds: [{ round: 1, votes: { [ME]: vote, [THEM]: vote }, votedBy: [ME, THEM] }] };
    };
    return {
      id: w.round, season: 2027, round: w.round, name: w.name, location: w.location, hasSprint: w.hasSprint, cancelled: false,
      sessions: kinds.map((kind) => ({ kind, startsAt: startsAt(kind), cancelled: false, resultsChangedAt: null,
        resultsState: !past ? "pending" : latest ? "provisional" : "final" })),
      entries, categories, verdicts: [verdict("flop", loser), verdict("surprise", winner)],
      rulings: past && !latest ? [
        { category: "bold", predictorId: ME, ruledBy: THEM, cameTrue: w.round % 3 === 0 },
        { category: "bold", predictorId: THEM, ruledBy: ME, cameTrue: w.round % 4 === 0 },
      ] : [],
      doubledBy: w.round === 3 ? [ME] : w.round === 6 ? [THEM] : [], results,
    };
  });

  return {
    season: 2027, serverNow: "", viewerId: ME,
    players: [{ id: ME, slot: 1, name: "Parsa", isAdmin: true }, { id: THEM, slot: 2, name: "Amir", isAdmin: false }],
    constructors: base.constructors as Constructor[], drivers: base.drivers as Driver[], weekends,
    title: {
      deadlineAt: weekends[0].categories[0].deadlineAt, closedAt: weekends[0].categories[0].deadlineAt, revealed: true, lockedBy: [ME, THEM],
      picks: { [ME]: { driverId: "norris", constructorId: teamOf("norris") }, [THEM]: { driverId: "russell", constructorId: teamOf("russell") } },
      championDriverId: null, championConstructorId: null,
    },
  };
}

interface Demo { cars?: Record<string, unknown>; images?: Map<string, Blob>; season: SeasonBundle; games: Record<number, { rolls: PWhatRoll[]; positions: number[]; startedAt: number | null }> }
const store = globalThis as typeof globalThis & { __demo?: Demo };
const demo = (): Demo => (store.__demo ??= { season: build(), games: {} });

/** Hides what the database would hide: the other player's pick until both have locked. */
function visible(season: SeasonBundle): SeasonBundle {
  return {
    ...season, serverNow: new Date().toISOString(),
    weekends: season.weekends.map((w) => ({
      ...w,
      categories: w.categories.map((c) => ({ ...c, picks: c.revealed ? c.picks : Object.fromEntries(Object.entries(c.picks).filter(([id]) => id === ME)) })),
    })),
  };
}

function evidence(round: number, kind: SessionKind): EvidenceRow[] {
  const rows = demo().season.weekends.find((w) => w.id === round)?.results[kind] ?? [];
  if (kind === "qualifying") return rows.map((r) => ({ driverId: r.driverId, incidents: [], radio: [], pits: [], stints: [] }));
  return rows.map((r, i) => {
    const stop = 16 + (i % 9);
    const laps = r.laps ?? 57;
    return {
      driverId: r.driverId, radio: [],
      incidents: i % 5 === 2 ? [
        { lap: 12, text: "Turn 4 incident noted: forcing another driver off the track", kind: "investigation" },
        { lap: 19, text: "5 second time penalty: forcing another driver off the track", kind: "penalty" },
      ] : [],
      pits: kind === "race" && laps > stop ? [{ lap: stop, laneSeconds: 22.4 + (i % 4), stopSeconds: 2.1 + (i % 7) / 3 }] : [],
      stints: laps > stop
        ? [{ compound: "MEDIUM", lapStart: 1, lapEnd: stop, ageAtStart: 0 }, { compound: "HARD", lapStart: stop + 1, lapEnd: laps, ageAtStart: 0 }]
        : [{ compound: "SOFT", lapStart: 1, lapEnd: laps, ageAtStart: 2 }],
    };
  });
}

function pwhat(round: number): PWhatGameState {
  const game = (demo().games[round] ??= { rolls: [], positions: [4, 11, 16], startedAt: null });
  if (game.startedAt && Date.now() > game.startedAt + 7500) { finish(round, null); return pwhat(round); }
  const rollNo = (game.rolls.length + 1) as PWhatRoll["rollNo"];
  return {
    serverNow: new Date().toISOString(), completed: game.rolls, finished: game.rolls.length === 3,
    live: game.startedAt
      ? { rollNo, position: game.positions[rollNo - 1], startedAt: new Date(game.startedAt).toISOString(), answerBy: new Date(game.startedAt + 6000).toISOString() }
      : null,
  };
}

function finish(round: number, driverId: string | null) {
  const game = demo().games[round];
  const rollNo = (game.rolls.length + 1) as PWhatRoll["rollNo"];
  game.rolls = [...game.rolls, { rollNo, position: game.positions[rollNo - 1], driverId }];
  game.startedAt = null;
  if (game.rolls.length === 3) lock(round, "pwhat", { rolls: game.rolls });
}

function lock(round: number, category: Category, value: object) {
  const state = demo().season.weekends.find((w) => w.id === round)!.categories.find((c) => c.category === category)!;
  state.picks[ME] = { category, ...value } as PickValue;
  if (!state.lockedBy.includes(ME)) state.lockedBy.push(ME);
  state.revealed = state.lockedBy.length === 2;
}

function run(fn: string, args: Args): unknown {
  const round = Number(args.p_weekend);
  const weekend = demo().season.weekends.find((w) => w.id === round);
  switch (fn) {
    case "get_season_bundle": return visible(demo().season);
    case "get_evidence": return evidence(round, args.p_kind as SessionKind);
    case "lock_pick": return lock(round, args.p_category as Category, args.p_pick as object);
    case "pwhat_state": return pwhat(round);
    case "pwhat_start": { pwhat(round); const game = demo().games[round]; game.startedAt ??= Date.now(); return pwhat(round); }
    case "pwhat_answer": finish(round, args.p_driver as string); return pwhat(round);
    case "set_double": weekend!.doubledBy = args.p_on ? [ME] : []; return null;
    case "cast_vote": {
      const verdict = weekend!.verdicts.find((v) => v.category === args.p_category)!;
      const vote = args.p_vote as VoteTarget;
      // The other player always comes round to your side.
      verdict.rounds.push({ round: verdict.round, votes: { [ME]: vote, [THEM]: vote }, votedBy: [ME, THEM] });
      Object.assign(verdict, { status: "agreed", agreed: vote });
      return null;
    }
    case "rule_pick":
      weekend!.rulings.push({ category: args.p_category as "bold", predictorId: THEM, ruledBy: ME, cameTrue: Boolean(args.p_came_true) });
      return null;
    case "get_cars": return demo().cars ?? {};
    case "save_car": (demo().cars ??= {})[ME] = args.p_design; return null;
    case "unused_car_images": return [];
    default: throw new Error("The demo can't save that");
  }
}

/** Admin tables. The query is ignored apart from the weekend. */
function table(name: string) {
  let round = 0;
  const data = () => {
    if (name === "sessions") {
      return demo().season.weekends.find((w) => w.id === round)?.sessions.map((s) => ({ kind: s.kind, starts_at: s.startsAt, admin_starts_at: null })) ?? [];
    }
    const at = new Date(Date.now() - HOUR).toISOString();
    if (name === "ingest_runs") {
      return demo().season.weekends.filter((w) => w.round < NOW_ROUND).toReversed().map((w, i) => ({
        id: i + 1, job: i % 2 ? "recheck" : "results", weekend_id: w.id, kind: "race", status: "done", attempts: 1, next_attempt_at: at, finished_at: at, message: null,
      }));
    }
    if (name === "results") {
      return demo().season.weekends.find((w) => w.id === round)?.results.race?.map((r) => ({ driver_id: r.driverId, source: "openf1" })) ?? [];
    }
    return [];
  };
  const query: Record<string, unknown> = { then: (done: (v: unknown) => unknown) => Promise.resolve({ data: data(), error: null }).then(done) };
  for (const step of ["select", "or", "order", "limit"]) query[step] = () => query;
  query.eq = (column: string, value: unknown) => { if (column === "weekend_id") round = Number(value); return query; };
  return query;
}

export function createDemoClient(): Client {
  return {
    auth: {
      getClaims: async () => ({ data: { claims: { sub: ME } }, error: null }),
      signInWithPassword: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
    },
    rpc: async (fn: string, args: Args) => {
      try { return { data: run(fn, args), error: null }; }
      catch (error) { return { data: null, error: { code: "demo", message: (error as Error).message } }; }
    },
    from: table,
    storage: {
      from: () => ({
        upload: async (id: string, bytes: Uint8Array<ArrayBuffer>) => { (demo().images ??= new Map()).set(id, new Blob([bytes])); return { data: { path: id }, error: null }; },
        download: async (id: string) => ({ data: demo().images?.get(id) ?? null, error: null }),
        remove: async () => ({ data: [], error: null }),
      }),
    },
  } as unknown as Client;
}
