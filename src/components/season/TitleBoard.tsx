import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { RULES } from "@/lib/scoring/rules";
import type { Player, SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, sides } from "@/lib/view";
import { calendar } from "./stats";

/** Both players' champions side by side, one band per title. A pick the bundle left out only says so. */
export function TitleBoard({ season }: { season: SeasonBundle }) {
  const { left, right } = sides(season);
  const { title } = season;
  const drivers = driverMap(season);
  const teams = constructorMap(season);
  const entries = calendar(season.weekends)[0]?.entries ?? [];
  const closed = title.closedAt !== null;
  const champion = title.championDriverId ? drivers.get(title.championDriverId) : undefined;
  const championTeam = title.championConstructorId ? teams.get(title.championConstructorId) : undefined;

  const missing = (player: Player) =>
    title.lockedBy.includes(player.id) ? "Locked" : closed ? "Missed the deadline" : "Not locked yet";

  function side(player: Player, kind: "driver" | "team") {
    const pick = title.picks[player.id];
    const driver = pick && kind === "driver" ? drivers.get(pick.driverId) : undefined;
    const team = pick
      ? teams.get(kind === "team" ? pick.constructorId : (entries.find((e) => e.driverId === pick.driverId)?.constructorId ?? ""))
      : undefined;
    const name = kind === "driver" ? driver?.lastName : team?.name;
    const result = kind === "driver" ? title.championDriverId : title.championConstructorId;
    const hit = pick && result === (kind === "driver" ? pick.driverId : pick.constructorId);
    const worth = kind === "driver" ? RULES.season.driversChampion : RULES.season.constructorsChampion;

    return (
      <div key={player.id} className="min-w-0">
        <p className="flex items-center gap-2 text-chalk-soft">
          <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} />
          <span className="truncate">{player.name}</span>
        </p>
        <div className="relative mt-3 min-h-20 pl-3.5 lg:min-h-32 lg:pl-6">
          <span aria-hidden className="absolute inset-y-0 left-0 w-1 rounded-full bg-rule lg:w-1.5" style={{ background: team?.colour }} />
          {driver && <p className="truncate text-chalk-soft lg:text-xl">{driver.firstName}</p>}
          {name ? (
            <p className={cx("big wrap-break-word lg:text-6xl", kind === "driver" ? "text-2xl" : "text-xl")}>{name}</p>
          ) : (
            <p className="big flex items-center gap-2 text-xl text-chalk-soft lg:text-4xl">
              {title.lockedBy.includes(player.id) && <LockIcon className="size-5 shrink-0" />}
              <span className="min-w-0">{missing(player)}</span>
            </p>
          )}
          {pick && result && <p className="mt-1 text-sm lg:text-base">{hit ? `Right, +${worth}` : "Missed"}</p>}
        </div>
      </div>
    );
  }

  const band = (heading: string, answer: string, kind: "driver" | "team", raised?: boolean) => (
    <section className={cx("px-5 py-8 lg:px-8 lg:py-14", raised && "bg-lift")}>
      <h2 className="big text-2xl lg:text-4xl">{heading}</h2>
      <p className="mt-2 text-chalk-soft">{answer}</p>
      <div className="mt-6 grid grid-cols-2 gap-5 lg:mt-10 lg:gap-16">{[left, right].map((p) => side(p, kind))}</div>
    </section>
  );

  return (
    <>
      {band(
        "Drivers' champion",
        champion ? `${champion.firstName} ${champion.lastName} won it.` : `Worth ${RULES.season.driversChampion} points if right.`,
        "driver",
      )}
      {band(
        "Constructors' champion",
        championTeam ? `${championTeam.name} won it.` : `Worth ${RULES.season.constructorsChampion} points if right.`,
        "team",
        true,
      )}
    </>
  );
}
