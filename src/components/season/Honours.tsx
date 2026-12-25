import { cx } from "@/components/ui/cx";
import type { SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, teamOf } from "@/lib/view";
import { honourBoard, honours, type Honour } from "./stats";

/** Fame and shame side by side, each on its own colour. Anyone named more than once stands out. */
export function Honours({ season }: { season: SeasonBundle }) {
  const { fame, shame } = honours(season.weekends);
  const drivers = driverMap(season);
  const teams = constructorMap(season);

  const hall = (title: string, about: string, tone: string, items: Honour[]) => (
    <section className={cx("px-5 py-12 lg:px-8 lg:py-20", tone)}>
      <h2 className="big text-3xl lg:text-[2.75rem]">{title}</h2>
      <p className="mt-2 text-white/80 lg:mt-3 lg:text-lg">{about}</p>
      {items.length === 0 ? (
        <p className="mt-7 lg:mt-10">Nobody yet.</p>
      ) : (
        <ol className="mt-7 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:mt-10 lg:gap-y-7">
          {honourBoard(items).map(({ target, weekends }) => {
            const driver = target.type === "driver" ? drivers.get(target.driverId) : undefined;
            const team = target.type === "team" ? teams.get(target.constructorId) : teamOf(season, weekends[0], target.driverId);
            const again = weekends.length > 1;
            return (
              <li key={target.type === "driver" ? target.driverId : target.constructorId} className={cx("min-w-0", again && "pb-2 sm:col-span-full lg:pb-3")}>
                <p className={cx("flex items-center gap-2.5", again ? "big text-3xl lg:text-5xl" : "text-lg font-medium")}>
                  <span className="min-w-0 wrap-break-word">{driver ? `${driver.firstName} ${driver.lastName}` : team?.name}</span>
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full shadow-[0_0_0_1.5px_rgb(255_255_255/0.5)]" style={{ background: team?.colour }} />
                </p>
                <p className={cx("text-white/80", again && "mt-1.5 lg:text-lg")}>{again && `${weekends.length} times: `}{weekends.map((w) => w.name.replace(/ Grand Prix$/, "")).join(", ")}</p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );

  return (
    <div className="grid lg:grid-cols-2">
      {hall("Hall of fame", "The good surprises you both agreed on.", "bg-[#4a3f16]", fame)}
      {hall("Hall of shame", "The big flops you both agreed on.", "bg-[#571d27]", shame)}
    </div>
  );
}
