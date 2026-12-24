/** Shared plumbing for the two data sources. Nothing personal goes into any request. */

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface HttpDeps {
  fetch?: Fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  /** Epoch ms. No request may run past this, so a route call ends inside its time limit. */
  deadline?: number;
  timeoutMs?: number;
}

export const USER_AGENT = "f1-predictions/0.1";

export async function getJson(url: string, deps: HttpDeps, emptyOn404 = false): Promise<unknown> {
  const now = deps.now ?? Date.now;
  let timeout = deps.timeoutMs ?? 8000;
  if (deps.deadline !== undefined) timeout = Math.min(timeout, deps.deadline - now());
  if (timeout <= 0) throw new Error("Out of time before the request could start");
  const res = await (deps.fetch ?? fetch)(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
  });
  if (emptyOn404 && res.status === 404) return [];
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).pathname}`);
  return res.json();
}
