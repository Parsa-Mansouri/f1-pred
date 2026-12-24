/** How a pick or a vote is said out loud. */
import type { Constructor, Driver, PickTarget, VoteTarget } from "@/lib/types";

export function targetName(target: PickTarget | VoteTarget, drivers: Driver[], teams: Constructor[]): string {
  if (target.type === "nobody") return "Nobody";
  if (target.type === "other") return target.text;
  if (target.type === "team") return teams.find((t) => t.id === target.constructorId)?.name ?? target.constructorId;
  const driver = drivers.find((d) => d.id === target.driverId);
  return driver ? `${driver.firstName} ${driver.lastName}` : target.driverId;
}
