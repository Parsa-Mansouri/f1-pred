import { Car, GridBox, Points, Scores, type ScoreSide } from "@/components/reveal/road";
import { BAR, type Outcome } from "@/components/reveal/shared";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";
import type { PlayerWeekendScore, SeasonBundle, WeekendBundle } from "@/lib/types";
import { driverMap, sides, teamOf } from "@/lib/view";

const OUTCOME: Record<string, Outcome> = { exact: "hit", near: "near", miss: "miss" };

/** Both players' answers to the same three positions. Only rendered once P-What is revealed. */
export function Compare({ season, weekend, scores }: {
  season: SeasonBundle;
  weekend: WeekendBundle;
  /** Keyed by player id. */
  scores: Record<string, PlayerWeekendScore>;
}) {
  const { left, right } = sides(season);
  const players = [left, right] as const;
  const drivers = driverMap(season);
  const picks = weekend.categories.find((c) => c.category === "pwhat")?.picks ?? {};
  const results = weekend.results.race?.length ? weekend.results.race : null;
  const rollsOf = (id: string) => {
    const pick = picks[id];
    return pick?.category === "pwhat" ? pick.rolls : [];
  };
  const linesOf = (id: string) => scores[id]?.lines.filter((l) => l.category === "pwhat") ?? [];
  const totalOf = (id: string) => linesOf(id).reduce((sum, l) => sum + l.points, 0);
  const scored = players.some((p) => linesOf(p.id).some((l) => ["exact", "near", "miss"].includes(l.outcome)));
  const totals = players.map((p) => ({ name: p.name, slot: p.slot, total: scored ? totalOf(p.id) : null, note: "0 points so far" })) as [ScoreSide, ScoreSide];
  const photoOf = (driverId: string) => {
    const entry = weekend.entries.find((e) => e.driverId === driverId);
    return entry ? carPhoto("grid", entry.constructorId, entry.carNumber) : null;
  };

  return (
    <div className="flex flex-1 flex-col lg:min-h-0">
      <Scores sides={totals}>
        <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">P-What</h1>
        <p className="text-chalk-soft lg:text-xl">{weekend.name}</p>
      </Scores>

      <div className="mt-4 grid flex-1 gap-8 px-2 lg:mt-[2svh] lg:min-h-0 lg:grid-cols-3 lg:grid-rows-[minmax(0,1fr)] lg:gap-[2vw] lg:px-8">
        {[1, 2, 3].map((rollNo) => {
          const position = players.flatMap((p) => rollsOf(p.id)).find((r) => r.rollNo === rollNo)?.position;
          const lines = players.map((p) => linesOf(p.id).find((l) => l.item === `roll${rollNo}`));
          const answers = players.map((p) => rollsOf(p.id).find((r) => r.rollNo === rollNo)?.driverId);
          const same = Boolean(answers[0]) && answers[0] === answers[1];
          const isVoid = lines.some((l) => l?.outcome === "void");
          const actual = results?.find((r) => r.position === position);
          const actualDriver = actual && drivers.get(actual.driverId);
          return (
            <section key={rollNo} aria-labelledby={`roll-${rollNo}`} className="flex min-w-0 flex-col text-center lg:min-h-0">
              <h2 id={`roll-${rollNo}`} className="big tabular text-6xl leading-none font-[800] [font-stretch:80%] lg:text-[min(8vw,13svh)]">
                {position ? `P${position}` : `Roll ${rollNo}`}
              </h2>
              <p className="mt-1 min-h-6 text-chalk-soft lg:text-lg">
                {isVoid
                  ? `Void: nobody was classified P${position}`
                  : actualDriver
                    ? `${actualDriver.firstName} ${actualDriver.lastName} finished there`
                    : position
                      ? "Race not run yet"
                      : "Neither of you rolled this one"}
              </p>
              <ul className={cx("mt-2 grid flex-1 grid-cols-2 rounded-xl py-2 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)]", same && "bg-chalk text-night")}>
                {players.map((p, i) => {
                  const id = answers[i];
                  const driver = id ? drivers.get(id) : undefined;
                  const line = lines[i];
                  return (
                    <li key={p.id} className="flex min-w-0 flex-col items-center px-1 lg:min-h-0">
                      <span className="relative flex h-44 w-full py-1 lg:h-auto lg:min-h-0 lg:flex-1">
                        {!same && <GridBox className="inset-x-[10%] h-[14%] min-h-3 border-3 border-chalk/55" />}
                        {driver && <Car src={photoOf(driver.id)} colour={teamOf(season, weekend, driver.id)?.colour} className="size-full" />}
                      </span>
                      <span aria-hidden className={cx("my-1 h-1 w-8 shrink-0 rounded-full", BAR[p.slot])} />
                      <p className={cx("big w-full truncate text-xl lg:text-[clamp(1.125rem,1.7vw,2.5rem)]", !driver && !same && "text-chalk-soft")}>
                        <span className="sr-only">{p.name}: </span>
                        {driver ? driver.lastName : position ? "Missed" : "Not played"}
                      </p>
                      <p className="flex min-h-7 items-center text-sm lg:text-base">
                        {line && <Points outcome={OUTCOME[line.outcome]} points={line.points} onPaint={same} />}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
