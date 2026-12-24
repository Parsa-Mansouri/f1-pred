/** Small read-only helpers shared by the screens. */
import type { CategoryState, Constructor, Driver, Player, SeasonBundle, WeekendBundle } from "./types";

export function sides(season: SeasonBundle): { me: Player; them: Player; left: Player; right: Player } {
  const me = season.players.find((p) => p.id === season.viewerId);
  const them = season.players.find((p) => p.id !== season.viewerId);
  if (!me || !them) throw new Error("Both players must exist before the season can start");
  const [left, right] = me.slot === 1 ? [me, them] : [them, me];
  return { me, them, left, right };
}

export const driverMap = (season: SeasonBundle): Map<string, Driver> =>
  new Map(season.drivers.map((d) => [d.id, d]));

export const constructorMap = (season: SeasonBundle): Map<string, Constructor> =>
  new Map(season.constructors.map((c) => [c.id, c]));

/** The team a driver is entered with for this weekend. */
export function teamOf(season: SeasonBundle, weekend: WeekendBundle, driverId: string): Constructor | undefined {
  const entry = weekend.entries.find((e) => e.driverId === driverId);
  return season.constructors.find((c) => c.id === entry?.constructorId);
}

/** Still accepts picks, by database time. */
export const isOpen = (state: CategoryState, serverNow: string) =>
  !state.closedAt && !state.voided && Date.parse(serverNow) < Date.parse(state.deadlineAt);

/** The next deadline across the season that is still ahead, with its weekend. */
export function nextLock(season: SeasonBundle) {
  return season.weekends
    .filter((w) => !w.cancelled)
    .flatMap((weekend) => weekend.categories.map((state) => ({ weekend, state })))
    .filter(({ state }) => isOpen(state, season.serverNow))
    .sort((a, b) => Date.parse(a.state.deadlineAt) - Date.parse(b.state.deadlineAt))[0];
}

/** True while something can change without this player acting, so the page should poll. */
export function isWaiting(season: SeasonBundle, weekend: WeekendBundle): boolean {
  const now = Date.parse(season.serverNow);
  const raceStart = Date.parse(weekend.sessions.find((s) => s.kind === "race")?.startsAt ?? "");
  const recent = now - raceStart < 4 * 86_400_000;
  return weekend.categories.some((c) => {
    if (c.voided || c.revealed) return false;
    return c.lockedBy.includes(season.viewerId) || Date.parse(c.deadlineAt) <= now;
  }) || (recent && weekend.verdicts.some((v) =>
    v.status === "voting" && v.rounds.some((r) => r.round === v.round && r.votedBy.includes(season.viewerId))));
}

/**
 * Whether a weekend is over: every session that ran has results. A cancelled race still ends one,
 * as long as another session scored.
 */
export function weekendDone(weekend: WeekendBundle): boolean {
  if (weekend.cancelled) return true;
  const ran = weekend.sessions.filter((s) => !s.cancelled);
  return ran.length > 0 && ran.every((s) => Boolean(weekend.results[s.kind]?.length));
}
