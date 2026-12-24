import { cx } from "@/components/ui/cx";
import { Plate } from "@/components/ui/Plate";
import { RULES } from "@/lib/scoring/rules";
import type { Player, SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, sides } from "@/lib/view";
import { calendar } from "./stats";

/** Both players' champions side by side. A pick the bundle left out shows as sealed. */
export function TitleBoard({ season }: { season: SeasonBundle }) {
  const { left, right } = sides(season);
  const { title } = season;
  const drivers = driverMap(season);
  const teams = constructorMap(season);
  const entries = calendar(season.weekends)[0]?.entries ?? [];
  const championDriver = title.championDriverId ? drivers.get(title.championDriverId) : undefined;
  const championTeam = title.championConstructorId ? teams.get(title.championConstructorId) : undefined;
  const closed = title.closedAt !== null;

  function column(player: Player) {
    const pick = title.picks[player.id];
    const locked = title.lockedBy.includes(player.id);
    const driver = pick ? drivers.get(pick.driverId) : undefined;
    const team = pick ? teams.get(pick.constructorId) : undefined;
    const driverTeam = teams.get(entries.find((e) => e.driverId === pick?.driverId)?.constructorId ?? "");
    const state = (champion: string | null, picked: string | undefined) =>
      !pick ? (locked ? "sealed" : "empty") : !champion ? "filled" : champion === picked ? "hit" : "miss";
    const driverState = state(title.championDriverId, pick?.driverId);
    const teamState = state(title.championConstructorId, pick?.constructorId);

    return (
      <div key={player.id} className="flex min-w-0 flex-col gap-1">
        <p className={cx("truncate px-3 py-2 font-bold", player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
          {player.name}
        </p>
        <Plate
          driver={driver}
          team={driverTeam}
          state={driverState}
          showName={false}
          points={driverState === "hit" ? RULES.season.driversChampion : 0}
          size="lg"
        />
        <Plate
          team={team}
          state={teamState}
          showName={false}
          points={teamState === "hit" ? RULES.season.constructorsChampion : 0}
          size="md"
        />
        <p className="min-h-10 text-sm leading-tight text-ink-soft wrap-break-word">
          {driver ? `${driver.firstName} ${driver.lastName}` : locked ? "Locked" : closed ? "Missed the deadline" : "Not locked yet"}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-1">
        {column(left)}
        {column(right)}
      </div>
      <p className="pt-2 wrap-break-word">
        {championDriver || championTeam
          ? [
              championDriver && `Drivers' champion: ${championDriver.firstName} ${championDriver.lastName}.`,
              championTeam && `Constructors' champion: ${championTeam.name}.`,
            ]
              .filter(Boolean)
              .join(" ")
          : `Each right champion is worth ${RULES.season.driversChampion} points.`}
      </p>
    </>
  );
}
