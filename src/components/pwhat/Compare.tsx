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
  const linesOf = (id: string) => scores[id]?.lines.filter((l) => l.category === "pwhat") ?? [];
  const totalOf = (id: string) => linesOf(id).reduce((sum, l) => sum + l.points, 0);
  const scored = players.some((p) => linesOf(p.id).some((l) => ["exact", "near", "miss"].includes(l.outcome)));
  const dot = (slot: 1 | 2) => <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", slot === 1 ? "bg-parsa" : "bg-amir")} />;

  return (
    <div>
      <dl className="gutter grid grid-cols-2 gap-4 pb-8 lg:max-w-3xl">
        {players.map((p) => (
          <div key={p.id} className="min-w-0">
            <dt className="flex items-center gap-2 font-medium">
              {dot(p.slot)}
              <span className="truncate">{p.name}</span>
            </dt>
            <dd className="flex items-baseline gap-1.5">
              <span className="big tabular text-6xl lg:text-8xl">{scored ? totalOf(p.id) : "0"}</span>
              <span className="text-sm text-chalk-soft">{scored ? "points" : "points so far"}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid lg:grid-cols-3">
        {[1, 2, 3].map((rollNo) => {
          const position = players.flatMap((p) => rollsOf(p.id)).find((r) => r.rollNo === rollNo)?.position;
          const lines = players.map((p) => linesOf(p.id).find((l) => l.item === `roll${rollNo}`));
          const isVoid = lines.some((l) => l?.outcome === "void");
          const actual = results?.find((r) => r.position === position);
          const actualDriver = actual && drivers.get(actual.driverId);
          return (
            <section key={rollNo} aria-labelledby={`roll-${rollNo}`} className={cx("gutter min-w-0 py-6 lg:py-12", rollNo % 2 === 1 && "bg-lift")}>
              <h2 id={`roll-${rollNo}`} className="big tabular text-5xl lg:text-8xl">
                {position ? `P${position}` : `Roll ${rollNo}`}
              </h2>
              <p className="mt-2 min-h-12 text-chalk-soft">
                {isVoid
                  ? `Void: nobody was classified P${position}`
                  : actualDriver
                    ? `${actualDriver.firstName} ${actualDriver.lastName} finished there`
                    : position
                      ? "Race not run yet"
                      : "Neither of you rolled this one"}
              </p>
              <ul className="mt-2 flex flex-col gap-2">
                {players.map((p, i) => {
                  const id = rollsOf(p.id).find((r) => r.rollNo === rollNo)?.driverId;
                  const driver = id ? drivers.get(id) : undefined;
                  const line = lines[i];
                  const hit = line?.outcome === "exact";
                  return (
                    <li key={p.id} className={cx("flex min-h-16 min-w-0 items-center gap-3 rounded-2xl px-3 py-2", hit ? "bg-chalk text-night" : "bg-lift-2")}>
                      <span aria-hidden className="h-9 w-1 shrink-0 rounded-full" style={{ background: (driver && teamOf(season, weekend, driver.id)?.colour) ?? "transparent" }} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm">
                          {dot(p.slot)}
                          <span className="truncate">{p.name}</span>
                        </p>
                        <p className={cx("big truncate text-2xl", !driver && !hit && "text-chalk-soft")}>
                          {driver ? driver.lastName : position ? "Missed" : "Not played"}
                        </p>
                      </div>
                      {line && line.outcome !== "void" && line.outcome !== "pending" && line.outcome !== "no_pick" && (
                        <p className="shrink-0 text-right">
                          <span className="big tabular block text-2xl">{line.points > 0 ? `+${line.points}` : "0"}</span>
                          <span className="text-sm">{hit ? "Exact" : line.outcome === "near" ? "Close" : "Missed"}</span>
                        </p>
                      )}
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
