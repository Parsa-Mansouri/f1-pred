import { Plate } from "@/components/ui/Plate";
import { cx } from "@/components/ui/cx";
import type { PlayerWeekendScore, SeasonBundle, WeekendBundle } from "@/lib/types";
import { driverMap, sides, teamOf } from "@/lib/view";

/** Both players' answers to the same three positions. Only rendered once P-What is revealed. */
export function Compare({ season, weekend, scores }: {
  season: SeasonBundle;
  weekend: WeekendBundle;
  /** Keyed by player id. */
  scores: Record<string, PlayerWeekendScore>;
}) {
  const { left, right } = sides(season);
  const players = [left, right];
  const drivers = driverMap(season);
  const picks = weekend.categories.find((c) => c.category === "pwhat")?.picks ?? {};
  const results = weekend.results.race?.length ? weekend.results.race : null;
  const rollsOf = (id: string) => {
    const pick = picks[id];
    return pick?.category === "pwhat" ? pick.rolls : [];
  };

  return (
    <div className="flex flex-col gap-4 px-4">
      <div aria-hidden className="grid grid-cols-2 gap-1">
        {players.map((p) => (
          <p key={p.id} className={cx("truncate px-3 py-2 font-bold", p.slot === 1 ? "bg-parsa text-night" : "bg-amir text-night")}>
            {p.name}
          </p>
        ))}
      </div>
      {[1, 2, 3].map((rollNo) => {
        const position = players.flatMap((p) => rollsOf(p.id)).find((r) => r.rollNo === rollNo)?.position;
        const lines = players.map((p) => scores[p.id]?.lines.find((l) => l.category === "pwhat" && l.item === `roll${rollNo}`));
        const isVoid = lines.some((l) => l?.outcome === "void");
        const actual = results?.find((r) => r.position === position);
        const actualDriver = actual && drivers.get(actual.driverId);
        return (
          <section key={rollNo} aria-labelledby={`roll-${rollNo}`}>
            <h2 id={`roll-${rollNo}`} className="flex flex-wrap items-baseline justify-between gap-x-3 pb-1">
              <span className="display text-3xl">
                {position ? `P${position}` : `Roll ${rollNo}`}
              </span>
              <span className="text-sm text-chalk-soft">
                {isVoid
                  ? `Void: nobody was classified P${position}`
                  : actualDriver
                    ? `${actualDriver.firstName} ${actualDriver.lastName} finished there`
                    : position
                      ? "Race not run yet"
                      : "Neither of you rolled this one"}
              </span>
            </h2>
            <div className="grid grid-cols-2 gap-1">
              {players.map((p, i) => {
                const id = rollsOf(p.id).find((r) => r.rollNo === rollNo)?.driverId;
                const driver = id ? drivers.get(id) : undefined;
                const outcome = lines[i]?.outcome;
                const scored = outcome === "exact" || outcome === "near" || outcome === "miss";
                return (
                  <div key={p.id} className="min-w-0">
                    <span className="sr-only">{p.name}: </span>
                    {driver ? (
                      <Plate
                        driver={driver}
                        team={teamOf(season, weekend, driver.id)}
                        state={scored ? (outcome === "exact" ? "hit" : outcome) : "filled"}
                        points={lines[i]?.points}
                        showName={!scored}
                      />
                    ) : (
                      <span className="rounded-plate grid h-12 place-items-center bg-lift-2 text-sm text-chalk-soft">{position ? "Missed" : "Not played"}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
