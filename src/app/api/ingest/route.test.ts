import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let rpcError: { message: string } | null = null;

/** Enough of the Supabase client for one ingestion call with nothing to do. */
const client = {
  rpc: async (name: string) => {
    calls.push(name);
    // What PostgREST returns for a composite function with nothing to claim.
    return { data: { id: null, job: null }, error: rpcError };
  },
  from: (table: string) => {
    const rows =
      table === "ingest_runs" ? [{ next_attempt_at: "2099-01-01T00:00:00Z", finished_at: "2099-01-01T00:00:00Z" }] : [];
    const chain: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => done({ data: rows, error: null }),
    };
    for (const m of ["select", "eq", "is", "order", "limit", "gte", "lte", "update", "insert"]) chain[m] = () => chain;
    return chain;
  },
};
const createServiceClient = vi.fn(() => client);
vi.mock("@/lib/supabase/service", () => ({ createServiceClient }));

const { GET, POST, maxDuration } = await import("./route");

const request = (method: string, token?: string) =>
  new Request("http://localhost/api/ingest", { method, headers: token ? { authorization: token } : {} });

beforeEach(() => {
  vi.stubEnv("INGEST_SECRET", "test-ingest");
  vi.stubEnv("CRON_SECRET", "test-cron");
  // No network in tests.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
  calls.length = 0;
  rpcError = null;
  createServiceClient.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("/api/ingest auth", () => {
  it.each([
    ["no header", POST, undefined],
    ["a wrong secret", POST, "Bearer nope"],
    ["the cron secret on POST", POST, "Bearer test-cron"],
    ["a bare secret", POST, "test-ingest"],
    ["the ingest secret on GET", GET, "Bearer test-ingest"],
    ["no header on GET", GET, undefined],
  ])("refuses %s", async (_, handler, token) => {
    const res = await handler(request("POST", token));
    expect(res.status).toBe(401);
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it.each([
    ["INGEST_SECRET", POST],
    ["CRON_SECRET", GET],
  ])("refuses everything while %s is unset", async (name, handler) => {
    vi.stubEnv(name, "");
    for (const token of ["Bearer ", "Bearer undefined", undefined]) {
      expect((await handler(request("POST", token))).status).toBe(401);
    }
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it("runs for the scheduler", async () => {
    const res = await POST(request("POST", "Bearer test-ingest"));
    expect(await res.json()).toEqual({ ok: true, calendar: "not_due", run: null });
    expect(calls).toEqual(["ingest_claim"]);
  });

  it("forces a calendar sync on the daily GET", async () => {
    const res = await GET(request("GET", "Bearer test-cron"));
    expect(await res.json()).toEqual({ ok: true, calendar: "failed", run: null });
    expect(fetch).toHaveBeenCalled();
  });

  it("hides errors and secrets", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    rpcError = { message: "internal detail" };
    const res = await POST(request("POST", "Bearer test-ingest"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "ingest_failed" });
    log.mockRestore();
  });

  it("is limited to 60 seconds", () => expect(maxDuration).toBe(60));
});
