import { describe, expect, it, vi } from "vitest";
import type { SessionKind } from "@/lib/types";
import { entrantsFrom, f1, races } from "./fixtures";
import type { Fetch } from "./http";
import { createJolpica } from "./jolpica";
import { createOpenF1 } from "./openf1";
import { calendarDue, ingest, nextAttempt, runOne, type ClaimedRun, type IngestDb, type SessionContext } from "./run";

const HOUR = 3_600_000;
const MINUTE = 60_000;
const END = Date.parse("2026-10-11T14:00:00Z");

const context = (over: Partial<SessionContext> = {}): SessionContext => ({
  season: 2026,
  startsAt: "2026-10-11T12:00:00Z",
  endsAt: "2026-10-11T14:00:00Z",
  adminStartsAt: null,
  cancelled: false,
  sessionKey: 11388,
  gridSessionKey: 11384,
  resultsState: "pending",
  raceStartsAt: "2026-10-11T12:00:00Z",
  entrants: entrantsFrom(11388),
  ...over,
});

/** Serves fixtures. A source listed in `down` fails; `empty` answers with no data. */
function sources(options: { down?: string[]; empty?: string[] } = {}) {
  const calls: { url: string; at: number; agent: string }[] = [];
  let clock = 0;
  const fetch: Fetch = async (url, init) => {
    const u = new URL(url);
    const source = u.host.includes("openf1") ? "openf1" : "jolpica";
    calls.push({ url, at: clock, agent: (init!.headers as Record<string, string>)["User-Agent"] });
    if (options.down?.includes(source)) return new Response("down", { status: 500 });
    if (source === "openf1") {
      const endpoint = u.pathname.split("/").pop()!;
      if (options.empty?.includes(endpoint) || options.empty?.includes("openf1")) return new Response("{}", { status: 404 });
      const key = u.searchParams.get("session_key") ?? u.searchParams.get("year")!;
      return Response.json(f1(endpoint, key));
    }
    let list = u.pathname.includes("/races/") ? races("races-2026") : races("results-2026-17");
    if (options.empty?.includes("jolpica") && !u.pathname.includes("/races/")) list = [];
    return Response.json({ MRData: { RaceTable: { Races: list } } });
  };
  const sleep = async (ms: number) => void (clock += ms);
  const deps = { fetch, sleep, now: () => clock };
  return { calls, openf1: createOpenF1(deps), jolpica: createJolpica(deps) };
}

function fakeDb(run: Partial<ClaimedRun> | null, ctx = context()) {
  return {
    claim: vi.fn<IngestDb["claim"]>(async () => run && { id: 7, job: "results", weekendId: 3, kind: "race" as SessionKind, attempts: 1, ...run }),
    finish: vi.fn<IngestDb["finish"]>(async () => {}),
    saveResults: vi.fn<IngestDb["saveResults"]>(async () => {}),
    saveEvidence: vi.fn<IngestDb["saveEvidence"]>(async () => {}),
    syncCalendar: vi.fn<IngestDb["syncCalendar"]>(async () => {}),
    loadSession: vi.fn<IngestDb["loadSession"]>(async () => ctx),
    calendarStatus: vi.fn<IngestDb["calendarStatus"]>(async () => ({
      nextAt: "2099-01-01T00:00:00Z",
      finishedAt: "2099-01-01T00:00:00Z",
      raceWeekend: false,
    })),
    recordCalendar: vi.fn<IngestDb["recordCalendar"]>(async () => {}),
  };
}

async function go(job: ClaimedRun["job"], age: number, options: Parameters<typeof sources>[0] = {}, ctx = context()) {
  const src = sources(options);
  const db = fakeDb({ job }, ctx);
  const outcome = await runOne({ db, openf1: src.openf1, jolpica: src.jolpica, now: () => END + age });
  const [, status, message, next] = db.finish.mock.calls[0] ?? [];
  const saved = db.saveResults.mock.calls.map(([, , rows, source, final]) => ({ count: rows.length, source, final }));
  return { db, src, outcome, status, message, wait: next ? next.getTime() - (END + age) : null, saved };
}

describe("backoff", () => {
  it.each([
    [35 * MINUTE, 10 * MINUTE],
    [2 * HOUR, HOUR],
    [12 * HOUR, 6 * HOUR],
    [71 * HOUR, 6 * HOUR],
  ])("waits the right time at age %i", (age, gap) => {
    expect(nextAttempt(END + age, END)!.getTime() - (END + age)).toBe(gap);
  });

  it("gives up at 72 hours", () => expect(nextAttempt(END + 72 * HOUR, END)).toBeNull());
});

describe("results", () => {
  it("saves OpenF1 as provisional, with requests 2.1s apart and an impersonal user agent", async () => {
    const r = await go("results", 35 * MINUTE);
    expect(r.saved).toEqual([{ count: 22, source: "openf1", final: false }]);
    expect(r.status).toBe("done");
    expect(r.src.calls.map((c) => c.at)).toEqual([0, 2100, 4200]);
    expect(new Set(r.src.calls.map((c) => c.agent))).toEqual(new Set(["f1-predictions/0.1"]));
  });

  it("does not try Jolpica in the first two hours", async () => {
    const r = await go("results", 35 * MINUTE, { down: ["openf1"] });
    expect(r).toMatchObject({ status: "retry", wait: 10 * MINUTE, saved: [] });
    expect(r.src.calls.every((c) => c.url.includes("openf1"))).toBe(true);
  });

  it("falls back to Jolpica after two hours", async () => {
    const r = await go("results", 3 * HOUR, { down: ["openf1"] });
    expect(r.saved).toEqual([{ count: 22, source: "jolpica", final: false }]);
  });

  it("asks a person after 72 hours", async () => {
    const r = await go("results", 80 * HOUR, { empty: ["openf1", "jolpica"] });
    expect(r).toMatchObject({ status: "needs_attention", wait: null, saved: [] });
  });

  it("never saves a partial classification", async () => {
    const src = sources();
    const db = fakeDb({});
    // STR is in the driver list but not yet in the results.
    const sessionResult = async (key: number) => (await src.openf1.sessionResult(key)).filter((r) => r.driver_number !== 18);
    await runOne({ db, openf1: { ...src.openf1, sessionResult }, jolpica: src.jolpica, now: () => END + HOUR });
    expect(db.saveResults).not.toHaveBeenCalled();
    expect(db.finish).toHaveBeenCalledWith(7, "retry", expect.stringContaining("STR"), expect.any(Date));
  });

  it("flags an unknown driver at once", async () => {
    const r = await go("results", HOUR, {}, context({ entrants: context().entrants.filter((e) => e.code !== "VER") }));
    expect(r).toMatchObject({ status: "needs_attention", saved: [] });
    expect(r.message).toContain("VER (car 3)");
  });

  it("keeps a final result final when requeued", async () => {
    const r = await go("results", 80 * HOUR, {}, context({ resultsState: "final" }));
    expect(r.saved).toEqual([{ count: 22, source: "jolpica", final: true }]);
  });

  it("waits for a session that moved later", async () => {
    const r = await go("results", 35 * MINUTE, {}, context({ adminStartsAt: "2026-10-12T12:00:00Z" }));
    expect(r.status).toBe("retry");
    expect(r.src.calls).toHaveLength(0);
  });

  it("does nothing for a cancelled session", async () => {
    const r = await go("results", HOUR, {}, context({ cancelled: true }));
    expect(r).toMatchObject({ status: "done", saved: [] });
  });

  it("reports a failed save as a retry", async () => {
    const src = sources();
    const db = fakeDb({});
    db.saveResults.mockRejectedValue(new Error("boom"));
    await runOne({ db, openf1: src.openf1, jolpica: src.jolpica, now: () => END + HOUR });
    expect(db.finish).toHaveBeenCalledWith(7, "retry", "boom", expect.any(Date));
  });
});

describe("recheck", () => {
  it("saves Jolpica as final", async () => {
    const r = await go("recheck", 24 * HOUR);
    expect(r.saved).toEqual([{ count: 22, source: "jolpica", final: true }]);
    expect(r.status).toBe("done");
  });

  it("re-fetches OpenF1 and retries while Jolpica has nothing", async () => {
    const r = await go("recheck", 24 * HOUR, { empty: ["jolpica"] });
    expect(r.saved).toEqual([{ count: 22, source: "openf1", final: false }]);
    expect(r).toMatchObject({ status: "retry", wait: 6 * HOUR });
  });

  it("leaves a final result alone", async () => {
    const r = await go("recheck", 24 * HOUR, { down: ["jolpica"] }, context({ resultsState: "final" }));
    expect(r).toMatchObject({ status: "retry", saved: [] });
  });
});

describe("failures around the classification", () => {
  it("saves without a grid when starting_grid fails", async () => {
    const src = sources();
    const db = fakeDb({});
    const openf1 = { ...src.openf1, startingGrid: async () => Promise.reject(new Error("HTTP 500")) };
    await runOne({ db, openf1, jolpica: src.jolpica, now: () => END + HOUR });
    expect(db.saveResults.mock.calls[0][2].every((row) => row.grid === null)).toBe(true);
    expect(db.finish).toHaveBeenCalledWith(7, "done", expect.stringContaining("Starting grid unavailable (HTTP 500)"), null);
  });

  it("does not blank a stored grid on the recheck", async () => {
    const src = sources({ empty: ["jolpica"] });
    const db = fakeDb({ job: "recheck" }, context({ resultsState: "provisional" }));
    const openf1 = { ...src.openf1, startingGrid: async () => Promise.reject(new Error("HTTP 500")) };
    await runOne({ db, openf1, jolpica: src.jolpica, now: () => END + 24 * HOUR });
    expect(db.saveResults).not.toHaveBeenCalled();
  });

  it("fills a withdrawal on the recheck from OpenF1's driver list", async () => {
    const src = sources();
    const entrants = [...context().entrants, { driverId: "x", code: "XXX", constructorId: "y" }];
    const db = fakeDb({ job: "recheck" }, context({ entrants }));
    await runOne({ db, openf1: src.openf1, jolpica: src.jolpica, now: () => END + 24 * HOUR });
    const [, , rows, source] = db.saveResults.mock.calls[0];
    expect(source).toBe("jolpica");
    expect(rows.find((row) => row.driverId === "x")).toMatchObject({ status: "dns", position: null });
  });

  it.each([
    [23, "retry"],
    [24, "needs_attention"],
  ])("after %i attempts a throwing save ends as %s", async (attempts, status) => {
    const src = sources();
    const db = fakeDb({ attempts });
    db.saveResults.mockRejectedValue(new Error("boom"));
    await runOne({ db, openf1: src.openf1, jolpica: src.jolpica, now: () => END + HOUR });
    expect(db.finish.mock.calls[0][1]).toBe(status);
  });
});

describe("evidence", () => {
  const evidence = async (age: number, over: Partial<ReturnType<typeof sources>["openf1"]> = {}, options = {}) => {
    const src = sources(options);
    const db = fakeDb({ job: "evidence" });
    await runOne({ db, openf1: { ...src.openf1, ...over }, jolpica: src.jolpica, now: () => END + age });
    return { db, status: db.finish.mock.calls[0][1], saved: db.saveEvidence.mock.calls[0]?.[2] };
  };

  it("saves all four parts and never touches results", async () => {
    const r = await evidence(HOUR);
    expect(Object.keys(r.saved![0]).sort()).toEqual(["driverId", "incidents", "pits", "radio", "stints"]);
    expect(r.db.saveResults).not.toHaveBeenCalled();
    expect(r.status).toBe("done");
  });

  it.each([
    ["teamRadio", "radio"],
    ["raceControl", "incidents"],
    ["pit", "pits"],
    ["stints", "stints"],
  ] as const)("leaves %s out when it fails, keeps the rest and retries", async (method, key) => {
    const r = await evidence(HOUR, { [method]: async () => Promise.reject(new Error("HTTP 500")) });
    expect(Object.keys(r.saved![0])).not.toContain(key);
    expect(Object.keys(r.saved![0])).toHaveLength(4);
    expect(r.status).toBe("retry");
  });

  it.each(["teamRadio", "stints"] as const)("retries while %s is empty, then accepts after 12h", async (method) => {
    const empty = { [method]: async () => [] };
    expect((await evidence(11 * HOUR, empty)).status).toBe("retry");
    const late = await evidence(13 * HOUR, empty);
    expect(late.status).toBe("done");
    expect(late.saved).toBeDefined();
  });

  it("saves nothing without a driver list", async () => {
    const r = await evidence(HOUR, { drivers: async () => [] });
    expect(r.saved).toBeUndefined();
    expect(r.status).toBe("retry");
  });

  it("gives up quietly", async () => {
    const r = await evidence(80 * HOUR, {}, { down: ["openf1"] });
    expect(r.status).toBe("done");
    expect(r.saved).toBeUndefined();
  });
});

describe("calendar", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const tomorrow = new Date(now + 20 * HOUR).toISOString();

  it("is due daily, and every 30 minutes on race weekends", () => {
    expect(calendarDue({ nextAt: null, finishedAt: null, raceWeekend: false }, now)).toBe(true);
    expect(calendarDue({ nextAt: ago(1), finishedAt: ago(24 * HOUR), raceWeekend: false }, now)).toBe(true);
    expect(calendarDue({ nextAt: tomorrow, finishedAt: ago(4 * HOUR), raceWeekend: false }, now)).toBe(false);
    expect(calendarDue({ nextAt: tomorrow, finishedAt: ago(31 * MINUTE), raceWeekend: true }, now)).toBe(true);
    expect(calendarDue({ nextAt: tomorrow, finishedAt: ago(29 * MINUTE), raceWeekend: true }, now)).toBe(false);
  });

  const run = async (forceCalendar: boolean, options = {}) => {
    const src = sources(options);
    const db = fakeDb(null);
    const result = await ingest({ db, openf1: src.openf1, jolpica: src.jolpica, now: () => now }, { forceCalendar });
    return { db, result };
  };

  it("skips when not due and syncs when forced", async () => {
    expect((await run(false)).result).toEqual({ calendar: "not_due", run: null });
    const { db, result } = await run(true);
    expect(result.calendar).toBe("synced");
    expect(db.syncCalendar.mock.calls[0][1]).toHaveLength(24);
  });

  it("retries in 30 minutes after a failure, and never syncs an empty calendar", async () => {
    for (const options of [{ down: ["openf1"] }, { empty: ["openf1"] }]) {
      const { db, result } = await run(true, options);
      expect(result.calendar).toBe("failed");
      expect(db.syncCalendar).not.toHaveBeenCalled();
      expect(db.recordCalendar.mock.calls[0][2].getTime()).toBe(now + 30 * MINUTE);
    }
  });
});

describe("time budget", () => {
  it("starts no request after the deadline", async () => {
    const fetch = vi.fn();
    const openf1 = createOpenF1({ fetch, now: () => 1000, deadline: 1000 });
    await expect(openf1.drivers(1)).rejects.toThrow("Out of time");
    expect(fetch).not.toHaveBeenCalled();
  });
});
