import type { SessionKind } from "@/lib/types";
import { getJson, type HttpDeps } from "./http";

export interface JolpicaRow {
  number: string;
  position: string;
  /** Absent in qualifying. Only a numeric value is a classified position. */
  positionText?: string;
  points?: string;
  grid?: string;
  laps?: string;
  status?: string;
  Time?: { millis?: string };
  Driver: { code?: string; familyName: string };
  Q1?: string;
  Q2?: string;
  Q3?: string;
}
export interface JolpicaRace {
  round: string;
  date: string;
  time?: string;
  Results?: JolpicaRow[];
  SprintResults?: JolpicaRow[];
  QualifyingResults?: JolpicaRow[];
}
interface Envelope {
  MRData?: { RaceTable?: { Races?: JolpicaRace[] } };
}

const BASE = "https://api.jolpi.ca/ergast/f1/";
const PATH: Record<SessionKind, string> = { race: "results", sprint: "sprint", qualifying: "qualifying" };

export function rowsOf(race: JolpicaRace | undefined, kind: SessionKind): JolpicaRow[] {
  if (!race) return [];
  const rows = { race: race.Results, sprint: race.SprintResults, qualifying: race.QualifyingResults }[kind];
  return rows ?? [];
}

/** Jolpica's round numbers are not ours, so match on when the race starts. */
export function findRound(races: JolpicaRace[], raceStartsAt: string): number | null {
  const target = Date.parse(raceStartsAt);
  let best: { round: number; off: number } | null = null;
  for (const race of races) {
    const off = Math.abs(Date.parse(`${race.date}T${race.time ?? "12:00:00Z"}`) - target);
    if (off <= 36 * 3_600_000 && (!best || off < best.off)) best = { round: Number(race.round), off };
  }
  return best?.round ?? null;
}

export function createJolpica(deps: HttpDeps = {}) {
  async function races(path: string): Promise<JolpicaRace[]> {
    const body = (await getJson(`${BASE}${path}/?format=json&limit=40`, deps)) as Envelope;
    const list = body?.MRData?.RaceTable?.Races;
    if (!Array.isArray(list)) throw new Error(`Unexpected Jolpica response for ${path}`);
    return list;
  }
  return {
    races: (season: number) => races(`${season}/races`),
    /** Empty when Jolpica has not published the session yet. */
    async results(season: number, round: number, kind: SessionKind): Promise<JolpicaRow[]> {
      return rowsOf((await races(`${season}/${round}/${PATH[kind]}`))[0], kind);
    },
  };
}
export type Jolpica = ReturnType<typeof createJolpica>;
