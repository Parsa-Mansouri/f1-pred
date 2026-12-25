import Link from "next/link";
import type { SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, teamOf } from "@/lib/view";
import { honours, type Honour } from "./stats";

export const HEADING = "mb-4 text-lg font-semibold lg:text-xl";

export function Honours({ season }: { season: SeasonBundle }) {
  const { fame, shame } = honours(season.weekends);
  const drivers = driverMap(season);
  const teams = constructorMap(season);

  const list = (title: string, empty: string, items: Honour[]) => (
    <section>
      <h2 className={HEADING}>{title}</h2>
      {items.length === 0 ? (
        <p className="text-tarmac-soft">{empty}</p>
      ) : (
        <ul>
          {items.map(({ weekend, target }) => {
            const driver = target.type === "driver" ? drivers.get(target.driverId) : undefined;
            const team = target.type === "team" ? teams.get(target.constructorId) : teamOf(season, weekend, target.driverId);
            return (
              <li key={weekend.id} className="border-t border-white/10">
                <Link href={`/weekend/${weekend.round}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-md px-2 py-1 transition-colors duration-150 hover:bg-white/6 active:bg-white/10">
                  <span aria-hidden className="h-5 w-1 shrink-0 rounded-full" style={{ background: team?.colour }} />
                  <span className="min-w-0 flex-1 leading-tight wrap-break-word">{driver ? `${driver.firstName} ${driver.lastName}` : team?.name}</span>
                  <span className="max-w-[45%] text-right text-sm leading-tight text-tarmac-soft">{weekend.name.replace(/ Grand Prix$/, "")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <>
      {list("Hall of fame", "Good surprises you both agree on go here.", fame)}
      {list("Hall of shame", "Big flops you both agree on go here.", shame)}
    </>
  );
}
