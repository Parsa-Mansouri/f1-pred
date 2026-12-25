import { cx } from "@/components/ui/cx";
import type { SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, teamOf } from "@/lib/view";
import { Car } from "./Car";
import { honourBoard, honours, type Honour } from "./stats";

/** Fame and shame side by side. Whoever is named most often stands beside their car; a flop's car has spun. */
export function Honours({ season, raised }: { season: SeasonBundle; raised?: boolean }) {
  const { fame, shame } = honours(season.weekends);
  const drivers = driverMap(season);
  const teams = constructorMap(season);

  const hall = (title: string, about: string, shameful: boolean, items: Honour[]) => {
    const board = honourBoard(items).map(({ target, weekends }) => {
      const driver = target.type === "driver" ? drivers.get(target.driverId) : undefined;
      const team = target.type === "team" ? teams.get(target.constructorId) : teamOf(season, weekends[0], target.driverId);
      const number = weekends[0].entries.find((e) => (target.type === "driver" ? e.driverId === target.driverId : e.constructorId === target.constructorId))?.carNumber;
      return {
        key: target.type === "driver" ? target.driverId : target.constructorId,
        name: driver ? driver.lastName : team?.name,
        full: driver ? `${driver.firstName} ${driver.lastName}` : team?.name,
        team,
        number,
        times: weekends.length,
        races: weekends.map((w) => w.name.replace(/ Grand Prix$/, "")).join(", "),
      };
    });
    const [first, ...others] = board;
    const tone = shameful ? "text-flop" : "text-surprise";
    return (
      <section>
        <h2 className="big text-2xl lg:text-4xl">{title}</h2>
        <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">{about}</p>
        {!first ? (
          <p className="mt-6">Nobody yet.</p>
        ) : (
          <>
            <div className="mt-6 flex items-center gap-6 lg:mt-10 lg:gap-10">
              <span aria-hidden className="flex w-24 shrink-0 justify-center lg:w-40">
                {first.team && <Car view="grid" constructorId={first.team.id} number={first.number} colour={first.team.colour} className={cx("h-44 w-auto lg:h-72", shameful && "rotate-[155deg]")} />}
              </span>
              <div className="min-w-0">
                <p className={cx("big text-6xl lg:text-8xl", tone)}>{first.times}<span className="text-2xl lg:text-4xl">{first.times === 1 ? " time" : " times"}</span></p>
                <p className="big mt-1 text-3xl wrap-break-word lg:text-5xl">{first.full}</p>
                <p className="mt-2 text-chalk-soft lg:text-lg">{first.races}</p>
              </div>
            </div>
            {others.length > 0 && (
              <ol start={2} className="mt-6 flex flex-col gap-4 lg:mt-10">
                {others.map((item) => (
                  <li key={item.key} className="flex items-baseline gap-6 lg:gap-10">
                    <span className={cx("big tabular w-24 shrink-0 text-center text-3xl lg:w-40", tone)}>{item.times}<span className="sr-only"> {item.times === 1 ? "time" : "times"}</span></span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-lg font-medium">
                        <span className="min-w-0 wrap-break-word">{item.full}</span>
                        <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: item.team?.colour }} />
                      </span>
                      <span className="block text-chalk-soft">{item.races}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>
    );
  };

  return (
    <div className={cx("grid gap-14 px-5 py-10 lg:grid-cols-2 lg:gap-[5vw] lg:px-8 lg:py-16", raised && "bg-lift")}>
      {hall("Hall of fame", "The good surprises you both agreed on.", false, fame)}
      {hall("Hall of shame", "The big flops you both agreed on.", true, shame)}
    </div>
  );
}
