/** Pure helpers that turn results into the numbers the evidence and verdict screens show. */
import type { Constructor, Driver, ResultRow, SeasonBundle, SessionKind, WeekendBundle } from "@/lib/types";

export type MainSession = Exclude<SessionKind, "qualifying">;

/** Places won (positive) or lost, or why there is no number. */
export type Change =
  | { kind: "moved"; places: number }
  | { kind: "out"; label: "Retired" | "Did not start" | "Disqualified" | "Not classified" }
  | { kind: "missing" };

export interface Car {
  driver: Driver;
  team: Constructor;
  /** The number painted on this weekend's car. */
  number: number;
  /** Always null in the sprint view: its grid comes from a session we don't store. */
  quali: ResultRow | null;
  result: ResultRow | null;
  change: Change;
}

const OUT = { dnf: "Retired", dns: "Did not start", dsq: "Disqualified" } as const;

function changeOf(row: ResultRow | null): Change {
  if (!row) return { kind: "missing" };
  if (row.status !== "finished") return { kind: "out", label: OUT[row.status] };
  if (row.position === null) return { kind: "out", label: "Not classified" };
  if (row.grid === null) return { kind: "missing" };
  return { kind: "moved", places: row.grid - row.position };
}

export function carsFor(season: SeasonBundle, weekend: WeekendBundle, kind: MainSession): Car[] {
  return weekend.entries.flatMap((entry) => {
    const driver = season.drivers.find((d) => d.id === entry.driverId);
    const team = season.constructors.find((c) => c.id === entry.constructorId);
    if (!driver || !team) return [];
    const find = (session: SessionKind) => weekend.results[session]?.find((r) => r.driverId === driver.id) ?? null;
    const result = find(kind);
    return [{ driver, team, number: entry.carNumber, quali: kind === "race" ? find("qualifying") : null, result, change: changeOf(result) }];
  });
}

export const teamCars = (cars: Car[], teamId: string) =>
  cars.filter((c) => c.team.id === teamId).sort((a, b) => a.driver.id.localeCompare(b.driver.id, "en"));

export const byFinish = (a: Car, b: Car) =>
  (a.result?.position ?? 99) - (b.result?.position ?? 99) ||
  (a.quali?.position ?? 99) - (b.quali?.position ?? 99) ||
  a.driver.lastName.localeCompare(b.driver.lastName, "en");

export const places = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? "place" : "places"}`;

export function changeWords(change: Change): string {
  if (change.kind === "missing") return "Not published";
  if (change.kind === "out") return change.label;
  if (change.places === 0) return "Held position";
  return `${change.places > 0 ? "Won" : "Lost"} ${places(change.places)}`;
}

export function lapTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = (seconds - minutes * 60).toFixed(3).padStart(6, "0");
  return minutes ? `${minutes}:${rest}` : rest;
}

/** A position, or words for why there isn't one. */
export function positionWords(row: ResultRow | null, session: SessionKind): string {
  if (!row) return "Not published";
  if (row.position !== null) return `P${row.position}`;
  if (session === "qualifying") return "No time";
  return row.status === "finished" ? "Not classified" : OUT[row.status];
}

/** One line on a driver's weekend. */
export function statLine(car: Car): string {
  return [
    `Qualified ${positionWords(car.quali, "qualifying")}`,
    `grid ${car.result?.grid ? `P${car.result.grid}` : "not published"}`,
    car.change.kind === "out" ? car.change.label.toLowerCase() : `finished ${positionWords(car.result, "race")}`,
    car.change.kind === "moved" ? changeWords(car.change).toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Qualifying gap from the last segment both drivers set a time in. */
export function qualiGap(car: Car, mate: Car): string {
  const a = car.quali?.qualifyingTimes;
  const b = mate.quali?.qualifyingTimes;
  if (!a || !b) return "Not published";
  for (let i = 2; i >= 0; i--) {
    const x = a[i];
    const y = b[i];
    if (x == null || y == null) continue;
    const gap = Math.abs(x - y).toFixed(3);
    return `${gap} s ${x <= y ? "faster" : "slower"} in Q${i + 1}`;
  }
  const silent = a.every((t) => t == null) ? car : mate;
  return `No gap: ${silent.driver.lastName} set no time`;
}

export function resultGap(car: Car, mate: Car): string {
  const a = car.result;
  const b = mate.result;
  if (!a || !b) return "Not published";
  const stopped = [car, mate].find((c) => c.result && c.result.status !== "finished");
  if (stopped) return `No gap: ${stopped.driver.lastName} ${OUT[stopped.result!.status as keyof typeof OUT].toLowerCase()}`;
  const down = (a.lapsDown ?? 0) - (b.lapsDown ?? 0);
  if (down !== 0) return `${Math.abs(down)} ${Math.abs(down) === 1 ? "lap" : "laps"} ${down < 0 ? "ahead" : "behind"}`;
  if (a.gapSeconds !== null && b.gapSeconds !== null) {
    const gap = a.gapSeconds - b.gapSeconds;
    return `${Math.abs(gap).toFixed(3)} s ${gap <= 0 ? "ahead" : "behind"}`;
  }
  if (a.position !== null && b.position !== null) {
    return `${places(b.position - a.position)} ${a.position < b.position ? "ahead" : "behind"}`;
  }
  return "Not published";
}

export interface TeamTotals {
  /** Combined places, only from cars that have a number. */
  places: number | null;
  /** How many of the team's cars that number covers. */
  counted: number;
  points: number | null;
  verdict: string;
}

export function teamTotals(cars: Car[]): TeamTotals {
  const moved = cars.flatMap((c) => (c.change.kind === "moved" ? [c.change.places] : []));
  const rows = cars.flatMap((c) => c.result ?? []);
  const lost = cars.filter((c) => c.change.kind === "moved" && c.change.places < 0);
  const won = cars.filter((c) => c.change.kind === "moved" && c.change.places > 0);
  const out = cars.flatMap((c) => (c.change.kind === "out" ? [`${c.driver.lastName}: ${c.change.label.toLowerCase()}`] : []));
  const side = (list: Car[], word: string) =>
    list.length === 0 ? null : list.length === cars.length && cars.length > 1 ? `Both cars ${word}` : `Only ${list[0].driver.lastName} ${word}`;
  const verdict = [side(lost, "lost places"), side(won, "won places"), ...out].filter(Boolean).join(". ");
  return {
    places: moved.length ? moved.reduce((a, b) => a + b, 0) : null,
    counted: moved.length,
    points: rows.length ? rows.reduce((sum, r) => sum + r.points, 0) : null,
    verdict: rows.length === 0 ? "Not published" : verdict || "Neither car won or lost a place",
  };
}
