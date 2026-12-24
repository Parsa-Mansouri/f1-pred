/** Pure conversions from either source into the shapes the database stores. */
import type { EvidenceRow, ResultRow, ResultStatus, SessionKind } from "@/lib/types";
import type { JolpicaRow } from "./jolpica";
import type {
  OpenF1Driver,
  OpenF1Grid,
  OpenF1Pit,
  OpenF1Radio,
  OpenF1RaceControl,
  OpenF1Result,
  OpenF1Stint,
} from "./openf1";

export type IngestRow = Omit<ResultRow, "overridden">;

/** A driver entered for the weekend, with the code both sources are matched on. */
export interface Entrant {
  driverId: string;
  code: string;
  constructorId: string;
  /** The entered team's names at OpenF1, to notice a driver who has moved. */
  openf1Names?: string[];
}

/** Evidence for one driver. A part that is left out keeps its stored value. */
export type EvidenceUpdate = Pick<EvidenceRow, "driverId"> & Partial<EvidenceRow>;

export type Normalized =
  | { ok: true; rows: IngestRow[]; notes: string[] }
  | { ok: false; reason: string; unknownDrivers: string[] };

const whole = (n: number) => (Number.isInteger(n) && n > 0 ? n : null);
const millis = (n: number) => Math.round(n * 1000) / 1000;

function unknownMessage(unknown: string[]): string {
  return (
    `Unknown driver for this weekend: ${unknown.join(", ")}. ` +
    "Add them with admin_add_driver and admin_set_entry, then requeue."
  );
}

/** Rejects partial data, so a half-published classification is never saved. */
export function completeness(rows: IngestRow[], entrants: Entrant[]): string | null {
  if (rows.length === 0) return "No results published yet";
  const seen = new Set(rows.map((r) => r.driverId));
  if (seen.size !== rows.length) return "A driver appears twice";
  const missing = entrants.filter((e) => !seen.has(e.driverId)).map((e) => e.code);
  if (missing.length) return `Missing entrants: ${missing.join(", ")}`;
  const positions = rows.flatMap((r) => (r.position === null ? [] : [r.position])).sort((a, b) => a - b);
  if (positions[0] !== 1) return "No winner";
  if (positions.some((p, i) => p !== i + 1)) return "Positions are not unique and contiguous from 1";
  return null;
}

/** More than this absent at once looks like a half-published driver list, not withdrawals. */
const MAX_WITHDRAWN = 4;

/** An entrant who is in neither the results nor the session's driver list did not start. */
function withdrawn(rows: IngestRow[], entrants: Entrant[], drivers: OpenF1Driver[]): IngestRow[] {
  // An empty list, or one with a code missing, cannot show that anybody is absent.
  if (drivers.length === 0 || drivers.some((d) => !d.name_acronym)) return [];
  const listed = new Set(drivers.map((d) => d.name_acronym));
  const seen = new Set(rows.map((r) => r.driverId));
  const absent = entrants.filter((e) => !seen.has(e.driverId) && !listed.has(e.code));
  if (absent.length > MAX_WITHDRAWN) return [];
  return absent.map((e) => ({
    driverId: e.driverId,
    constructorId: e.constructorId,
    position: null,
    grid: null,
    status: "dns",
    laps: null,
    gapSeconds: null,
    lapsDown: null,
    qualifyingTimes: null,
    points: 0,
  }));
}

function gate(rows: IngestRow[], entrants: Entrant[], unknown: string[], notes: string[] = []): Normalized {
  if (unknown.length) return { ok: false, reason: unknownMessage(unknown), unknownDrivers: unknown };
  const reason = completeness(rows, entrants);
  if (reason) return { ok: false, reason, unknownDrivers: [] };
  return { ok: true, rows: [...rows].sort((a, b) => (a.position ?? 99) - (b.position ?? 99)), notes };
}

/** Fields that mean nothing for a session or status are blanked, so both sources agree. */
function tidy(kind: SessionKind, row: IngestRow): IngestRow {
  if (kind === "qualifying") {
    const status: ResultStatus = row.status === "dnf" ? "finished" : row.status;
    const position = status === "finished" ? row.position : null;
    return { ...row, position, status, grid: null, laps: null, gapSeconds: null, lapsDown: null, points: 0 };
  }
  const out = { ...row, qualifyingTimes: null };
  if (out.status === "dns" || out.status === "dsq") {
    Object.assign(out, { position: null, laps: null, gapSeconds: null, lapsDown: null });
  }
  if (out.status === "dnf") Object.assign(out, { gapSeconds: null, lapsDown: null });
  return out;
}

export function fromOpenF1(
  kind: SessionKind,
  data: { results: OpenF1Result[]; drivers: OpenF1Driver[]; grid: OpenF1Grid[] },
  entrants: Entrant[],
): Normalized {
  const codeByNumber = new Map(data.drivers.map((d) => [d.driver_number, d.name_acronym]));
  const byCode = new Map(entrants.map((e) => [e.code, e]));
  const grid = new Map(data.grid.map((g) => [g.driver_number, g.position]));
  const teamByNumber = new Map(data.drivers.map((d) => [d.driver_number, d.team_name]));
  const unknown: string[] = [];
  const uncoded: number[] = [];
  const notes: string[] = [];
  const rows: IngestRow[] = [];

  for (const r of data.results) {
    const code = codeByNumber.get(r.driver_number);
    if (!code) {
      uncoded.push(r.driver_number);
      continue;
    }
    const entrant = byCode.get(code);
    if (!entrant) {
      unknown.push(`${code} (car ${r.driver_number})`);
      continue;
    }
    const team = teamByNumber.get(r.driver_number);
    if (team && entrant.openf1Names?.length && !entrant.openf1Names.includes(team)) {
      notes.push(`Team mismatch: ${code} is ${team} at OpenF1 but entered for ${entrant.constructorId}`);
    }
    const gap = Array.isArray(r.gap_to_leader) ? null : r.gap_to_leader;
    const lapped = typeof gap === "string" ? /\+(\d+)\s+LAP/i.exec(gap) : null;
    rows.push(
      tidy(kind, {
        driverId: entrant.driverId,
        constructorId: entrant.constructorId,
        position: typeof r.position === "number" ? whole(r.position) : null,
        grid: whole(grid.get(r.driver_number) ?? 0),
        status: r.dsq ? "dsq" : r.dns ? "dns" : r.dnf ? "dnf" : "finished",
        laps: r.number_of_laps,
        gapSeconds: typeof gap === "number" ? millis(gap) : null,
        lapsDown: lapped ? Number(lapped[1]) : null,
        qualifyingTimes: Array.isArray(r.duration) ? [0, 1, 2].map((i) => (r.duration as (number | null)[])[i] ?? null) : null,
        points: r.points ?? 0,
      }),
    );
  }
  // A missing code is a half-published driver list, so it is worth retrying.
  if (uncoded.length && !unknown.length) {
    return { ok: false, reason: `Driver list has no code yet for car ${uncoded.join(", ")}`, unknownDrivers: [] };
  }
  rows.push(...withdrawn(rows, entrants, data.drivers).map((row) => tidy(kind, row)));
  return gate(rows, entrants, unknown, notes);
}

/** "1:33.241" or "59.123" to seconds. */
export function lapSeconds(text: string | undefined): number | null {
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(text ?? "");
  return m ? millis(Number(m[1] ?? 0) * 60 + Number(m[2])) : null;
}

function jolpicaStatus(r: JolpicaRow): ResultStatus {
  const text = r.positionText ?? "";
  const status = r.status ?? "";
  if (text === "D" || text === "E" || /disqualified|excluded/i.test(status)) return "dsq";
  if (text === "W" || text === "F" || /did not (start|qualify|prequalify)|withdr/i.test(status)) return "dns";
  return /^(finished|lapped|\+\d+ laps?)$/i.test(status) ? "finished" : "dnf";
}

export function fromJolpica(
  kind: SessionKind,
  source: JolpicaRow[],
  entrants: Entrant[],
  /** OpenF1's driver list for the session, which shows who withdrew. */
  drivers: OpenF1Driver[] = [],
): Normalized {
  const byCode = new Map(entrants.map((e) => [e.code, e]));
  const winner = source.find((r) => r.positionText === "1");
  const unknown: string[] = [];
  const rows: IngestRow[] = [];

  for (const r of source) {
    const entrant = r.Driver.code ? byCode.get(r.Driver.code) : undefined;
    if (!entrant) {
      unknown.push(`${r.Driver.code ?? r.Driver.familyName} (car ${r.number})`);
      continue;
    }
    const quali = kind === "qualifying";
    const times = [r.Q1, r.Q2, r.Q3].map(lapSeconds);
    const status: ResultStatus = quali ? "finished" : jolpicaStatus(r);
    // Qualifying rows are all numbered. A driver with no time has no position in OpenF1.
    const position = quali
      ? times.some((t) => t !== null) ? whole(Number(r.position)) : null
      : whole(Number(r.positionText));
    const laps = r.laps === undefined ? null : Number(r.laps);
    const down = status === "finished" && laps !== null && winner?.laps ? Number(winner.laps) - laps : 0;
    // Jolpica times lapped cars too, over fewer laps, so that is not a gap.
    const time =
      down === 0 && r.Time?.millis && winner?.Time?.millis ? Number(r.Time.millis) - Number(winner.Time.millis) : null;
    rows.push(
      tidy(kind, {
        driverId: entrant.driverId,
        constructorId: entrant.constructorId,
        position,
        grid: whole(Number(r.grid ?? 0)),
        status,
        laps,
        gapSeconds: time === null ? null : time / 1000,
        lapsDown: down > 0 ? down : null,
        qualifyingTimes: quali ? times : null,
        points: Number(r.points ?? 0),
      }),
    );
  }
  // Nothing published stays "nothing published".
  if (rows.length) rows.push(...withdrawn(rows, entrants, drivers).map((row) => tidy(kind, row)));
  return gate(rows, entrants, unknown);
}

type Incident = EvidenceRow["incidents"][number];

/** Race control names cars in the text, usually with `driver_number` null. */
export function carsNamed(message: string): { number: number; code: string }[] {
  const lists = message.match(/\bCARS? \d+ \([A-Z]{3}\)(?:(?:,| AND|, AND) \d+ \([A-Z]{3}\))*/g) ?? [];
  return lists.flatMap((list) =>
    [...list.matchAll(/(\d+) \(([A-Z]{3})\)/g)].map((m) => ({ number: Number(m[1]), code: m[2] })),
  );
}

/** Null means noise: blue flags, deleted lap times, and the second mention of a served penalty. */
export function incidentKind(message: string, flag: string | null): Incident["kind"] | null {
  if (flag === "BLUE" || /PENALTY SERVED|\b(LAP|TIME [\d:.]+) DELETED\b/.test(message)) return null;
  if (/NO (FURTHER|PENALTY)|INVESTIGAT|REVIEWED/.test(message)) return "investigation";
  if (/PENALTY/.test(message)) return "penalty";
  if (flag || /\bFLAG\b/.test(message)) return "flag";
  return "incident";
}

export function toEvidence(
  data: {
    drivers: OpenF1Driver[];
    raceControl: OpenF1RaceControl[];
    radio: OpenF1Radio[];
    pits: OpenF1Pit[];
    stints: OpenF1Stint[];
  },
  entrants: Entrant[],
): { rows: EvidenceRow[]; unknownDrivers: string[] } {
  const byCode = new Map(entrants.map((e) => [e.code, e]));
  const rows = new Map<string, EvidenceRow>(
    entrants.map((e) => [e.driverId, { driverId: e.driverId, incidents: [], radio: [], pits: [], stints: [] }]),
  );
  const codeByNumber = new Map(data.drivers.map((d) => [d.driver_number, d.name_acronym]));
  const unknown = new Set<string>();

  const forCode = (code: string | null | undefined, number: number) => {
    const entrant = code ? byCode.get(code) : undefined;
    if (!entrant) unknown.add(`${code ?? "no code"} (car ${number})`);
    return entrant ? rows.get(entrant.driverId) : undefined;
  };
  const forNumber = (number: number) => forCode(codeByNumber.get(number), number);

  for (const m of [...data.raceControl].sort((a, b) => a.date.localeCompare(b.date))) {
    const kind = incidentKind(m.message, m.flag);
    if (!kind) continue;
    const named = carsNamed(m.message);
    const targets = named.length
      ? named.map((c) => forCode(c.code, c.number))
      : m.driver_number === null ? [] : [forNumber(m.driver_number)];
    for (const row of new Set(targets)) row?.incidents.push({ lap: m.lap_number, text: m.message, kind });
  }
  for (const r of [...data.radio].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!r.recording_url?.startsWith("https://")) continue;
    forNumber(r.driver_number)?.radio.push({ at: r.date, url: r.recording_url });
  }
  for (const p of data.pits) {
    if (p.lap_number === null) continue;
    forNumber(p.driver_number)?.pits.push({
      lap: p.lap_number,
      laneSeconds: p.lane_duration ?? p.pit_duration ?? null,
      stopSeconds: p.stop_duration ?? null,
    });
  }
  for (const s of [...data.stints].sort((a, b) => a.stint_number - b.stint_number)) {
    if (s.lap_start === null) continue;
    forNumber(s.driver_number)?.stints.push({
      compound: s.compound ?? "UNKNOWN",
      lapStart: s.lap_start,
      lapEnd: s.lap_end ?? s.lap_start,
      ageAtStart: s.tyre_age_at_start ?? 0,
    });
  }
  return { rows: [...rows.values()], unknownDrivers: [...unknown] };
}
