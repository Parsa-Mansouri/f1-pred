import { getJson, type HttpDeps } from "./http";

export interface OpenF1Meeting {
  meeting_key: number;
  meeting_name: string;
  location: string;
  date_start: string;
  is_cancelled?: boolean;
}
export interface OpenF1Session {
  session_key: number;
  meeting_key: number;
  session_name: string;
  date_start: string;
  date_end: string | null;
  is_cancelled?: boolean;
}
export interface OpenF1Driver {
  driver_number: number;
  name_acronym: string | null;
  team_name: string | null;
}
export interface OpenF1Result {
  driver_number: number;
  /** A string such as "RT" can appear in qualifying. */
  position: number | string | null;
  number_of_laps: number | null;
  points?: number | null;
  dnf: boolean;
  dns: boolean;
  dsq: boolean;
  /** Arrays of Q1, Q2, Q3 in qualifying. */
  duration: number | (number | null)[] | null;
  gap_to_leader: number | string | (number | null)[] | null;
}
export interface OpenF1Grid {
  driver_number: number;
  position: number | null;
}
export interface OpenF1RaceControl {
  date: string;
  driver_number: number | null;
  lap_number: number | null;
  category: string;
  flag: string | null;
  message: string;
}
export interface OpenF1Radio {
  driver_number: number;
  date: string;
  recording_url: string;
}
export interface OpenF1Pit {
  driver_number: number;
  lap_number: number | null;
  lane_duration?: number | null;
  pit_duration?: number | null;
  stop_duration?: number | null;
}
export interface OpenF1Stint {
  driver_number: number;
  stint_number: number;
  lap_start: number | null;
  lap_end: number | null;
  compound: string | null;
  tyre_age_at_start: number | null;
}

/** The free tier allows 30 requests a minute. */
export const OPENF1_GAP_MS = 2100;
const BASE = "https://api.openf1.org/v1/";

export function createOpenF1(deps: HttpDeps = {}) {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let last = -Infinity;
  let queue: Promise<unknown> = Promise.resolve();

  function get<T>(path: string): Promise<T[]> {
    // Queued, so parallel callers cannot skip the gap between requests.
    const next = queue.then(async () => {
      const wait = last + OPENF1_GAP_MS - now();
      if (wait > 0) await sleep(wait);
      last = now();
      const body = await getJson(BASE + path, deps, true);
      if (!Array.isArray(body)) throw new Error(`Unexpected OpenF1 response for ${path}`);
      return body as T[];
    });
    queue = next.catch(() => undefined);
    return next;
  }

  const bySession = <T>(endpoint: string) => (key: number) => get<T>(`${endpoint}?session_key=${key}`);
  return {
    meetings: (year: number) => get<OpenF1Meeting>(`meetings?year=${year}`),
    sessions: (year: number) => get<OpenF1Session>(`sessions?year=${year}`),
    drivers: bySession<OpenF1Driver>("drivers"),
    sessionResult: bySession<OpenF1Result>("session_result"),
    startingGrid: bySession<OpenF1Grid>("starting_grid"),
    raceControl: bySession<OpenF1RaceControl>("race_control"),
    teamRadio: bySession<OpenF1Radio>("team_radio"),
    pit: bySession<OpenF1Pit>("pit"),
    stints: bySession<OpenF1Stint>("stints"),
  };
}
export type OpenF1 = ReturnType<typeof createOpenF1>;
