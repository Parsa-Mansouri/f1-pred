import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { RULES } from "@/lib/scoring/rules";
import type { Player, SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap } from "@/lib/view";
import { Car, tint } from "./Car";
import { calendar } from "./stats";

/**
 * One player's champion on its team's colour, the car big. A pick the bundle left out only says so.
 * On asphalt the car stands on the road instead, in a painted grid box.
 */
export function TitleTile({ season, player, kind, onRoad = false, className }: {
  season: SeasonBundle;
  player: Player;
  kind: "driver" | "team";
  onRoad?: boolean;
  className?: string;
}) {
  const { title } = season;
  const entries = calendar(season.weekends)[0]?.entries ?? [];
  const pick = title.picks[player.id];
  const driver = pick && kind === "driver" ? driverMap(season).get(pick.driverId) : undefined;
  const team = pick
    ? constructorMap(season).get(kind === "team" ? pick.constructorId : (entries.find((e) => e.driverId === pick.driverId)?.constructorId ?? ""))
    : undefined;
  const name = kind === "driver" ? driver?.lastName : team?.name;
  const cars = entries.filter((e) => (kind === "driver" ? e.driverId === pick?.driverId : e.constructorId === pick?.constructorId));
  const result = kind === "driver" ? title.championDriverId : title.championConstructorId;
  const hit = pick && result === (kind === "driver" ? pick.driverId : pick.constructorId);
  const worth = kind === "driver" ? RULES.season.driversChampion : RULES.season.constructorsChampion;
  const missing = title.lockedBy.includes(player.id) ? "Locked" : title.closedAt !== null ? "Missed the deadline" : "Not locked yet";

  return (
    <div
      className={cx("relative flex min-w-0 flex-col", onRoad ? "px-1 lg:px-4" : cx("rounded-2xl p-3 lg:p-5", !name && "bg-lift-2"), className)}
      style={!onRoad && name ? { background: tint(team?.colour) } : undefined}
    >
      {onRoad && <span aria-hidden className="absolute inset-x-0 top-0 h-6 border-3 border-b-0 border-chalk/60 lg:h-12" />}
      <p className={cx("flex items-center gap-2", onRoad ? "justify-center pt-2.5 lg:pt-5 lg:text-lg" : "text-sm lg:text-base")}>
        <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} />
        <span className="truncate">{player.name}</span>
      </p>
      {/* The picture takes whatever height is left and never pushes the name out. */}
      <div className="relative min-h-0 flex-1">
        <div className={cx("absolute inset-0 flex items-center justify-center py-2", cars.length > 1 && "-space-x-[8%]")}>
          {name && team ? (
            cars.map((c) => <Car key={c.driverId} constructorId={c.constructorId} number={c.carNumber} colour={team.colour} className="h-full min-w-0 flex-1" />)
          ) : (
            <LockIcon className={cx("size-8 lg:size-12", !title.lockedBy.includes(player.id) && "opacity-40")} />
          )}
        </div>
      </div>
      <div className={onRoad ? "text-center" : undefined}>
        {driver && <p className="truncate text-sm opacity-80 lg:text-lg">{driver.firstName}</p>}
        <p className={cx("big wrap-break-word", kind === "driver" ? "text-2xl lg:text-[clamp(1.75rem,3.2vw,4.5rem)]" : "text-xl lg:text-[clamp(1.5rem,2.4vw,3.25rem)]", !name && "text-chalk-soft")}>
          {name ?? missing}
        </p>
        {pick && result && <p className="mt-1 text-sm font-medium lg:text-base">{hit ? `Right, +${worth}` : "Missed"}</p>}
      </div>
    </div>
  );
}
