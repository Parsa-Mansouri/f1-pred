import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, teamOf } from "@/lib/view";
import { honours, type Honour } from "./stats";

export function Honours({ season }: { season: SeasonBundle }) {
  const { fame, shame } = honours(season.weekends);
  const drivers = driverMap(season);
  const teams = constructorMap(season);

  const list = (title: string, tone: string, empty: string, items: Honour[]) => (
    <div>
      <h2 className={cx("display pb-2 text-2xl", tone)}>{title}</h2>
      {items.length === 0 ? (
        <p className="text-ink-soft">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map(({ weekend, target }) => {
            const driver = target.type === "driver" ? drivers.get(target.driverId) : undefined;
            const team =
              target.type === "team" ? teams.get(target.constructorId) : teamOf(season, weekend, target.driverId);
            return (
              <li key={weekend.id}>
                <Link
                  href={`/weekend/${weekend.round}`}
                  className="rounded-plate flex min-h-14 items-center gap-2 bg-white px-3 py-1 shadow-[inset_0_0_0_1px_var(--color-edge)] transition-transform duration-100 active:scale-[0.99]"
                >
                  <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: team?.colour }} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-bold wrap-break-word">
                      {driver ? `${driver.firstName} ${driver.lastName}` : team?.name}
                    </span>
                    <span className="block text-sm text-ink-soft wrap-break-word">{weekend.name}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <>
      {list("Hall of fame", "text-surprise", "Agreed good surprises will be listed here.", fame)}
      {list("Hall of shame", "text-flop", "Agreed big flops will be listed here.", shame)}
    </>
  );
}
