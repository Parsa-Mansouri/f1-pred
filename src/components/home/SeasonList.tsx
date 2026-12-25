import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import type { Player, SeasonBundle, SeasonScore } from "@/lib/types";
import { calledOff, isFinished } from "@/components/season/stats";
import { currentWeekend, raceStart } from "./model";
import { LocalDate } from "./LocalDate";

const TAG = "rounded-plate border border-rule px-1.5 text-xs leading-5 font-semibold";

/** One slot per weekend. Finished ones show both scores in the players' columns. */
export function SeasonList({ season, scores, players }: {
  season: SeasonBundle;
  scores: SeasonScore;
  players: Player[];
}) {
  const current = currentWeekend(season);
  const now = Date.parse(season.serverNow);

  return (
    <ol className="flex flex-col gap-1.5 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(17.5rem,1fr))] lg:gap-2 min-[120rem]:grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]">
      {season.weekends
        .toSorted((a, b) => a.round - b.round)
        .map((weekend) => {
          const score = scores.weekends.find((s) => s.weekendId === weekend.id);
          const cancelled = calledOff(weekend);
          const isCurrent = weekend.id === current?.id;
          const start = raceStart(weekend);
          const started = Boolean(start && Date.parse(start) <= now);
          // The current weekend can already have qualifying or sprint points.
          const showScores = !cancelled && (isFinished(weekend) || Object.values(weekend.results).some((r) => r?.length));
          const provisional = showScores && isFinished(weekend) && score?.provisional;
          const noRace = !cancelled && weekend.sessions.some((s) => s.kind === "race" && s.cancelled);
          const doubles = players.filter((p) => weekend.doubledBy.includes(p.id));
          const name = weekend.name.replace(/ Grand Prix$/, "");

          return (
            <li key={weekend.id}>
              <Link
                href={`/weekend/${weekend.round}`}
                aria-current={isCurrent ? "step" : undefined}
                className={cx(
                  "rounded-plate flex min-h-14 items-center gap-2 py-1.5 pr-2 transition-transform duration-100 active:scale-[0.99] lg:h-full min-[120rem]:min-h-[5.25rem] min-[120rem]:pr-3 min-[120rem]:text-lg",
                  cancelled
                    ? "bg-lift-2 text-chalk-soft hover:shadow-[inset_0_0_0_1px_var(--color-chalk)]"
                    : isCurrent
                      ? "bg-lift shadow-[inset_0_0_0_3px_var(--color-chalk)] lg:bg-chalk lg:text-night lg:hover:bg-chalk-soft"
                      : "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)] hover:bg-lift-2",
                )}
              >
                <span className="display w-10 shrink-0 text-center text-2xl min-[120rem]:w-14 min-[120rem]:text-4xl">
                  <span className="sr-only">Round </span>
                  {weekend.round}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cx("truncate font-bold leading-snug", cancelled && "line-through")}>{name}</span>
                  {(isCurrent || weekend.hasSprint || noRace || doubles.length > 0 || provisional || cancelled) && (
                    <span className="flex flex-wrap items-center gap-1">
                      {cancelled && <Badge kind="cancelled" />}
                      {isCurrent && (
                        <span className="rounded-plate bg-chalk px-1.5 text-xs leading-5 font-semibold text-night lg:bg-lift lg:text-chalk">
                          {started ? "Results pending" : "Up next"}
                        </span>
                      )}
                      {weekend.hasSprint && !cancelled && <span className={TAG}>Sprint</span>}
                      {noRace && <span className={TAG}>Race cancelled</span>}
                      {!cancelled &&
                        doubles.map((p) => (
                          <span
                            key={p.id}
                            className={cx(
                              "rounded-plate tabular px-1.5 text-xs leading-5 font-bold",
                              p.slot === 1 ? "bg-parsa text-night" : "bg-amir text-night",
                            )}
                          >
                            <span aria-hidden>×2</span>
                            <span className="sr-only">{p.name} scores double</span>
                          </span>
                        ))}
                      {provisional && <Badge kind="provisional" />}
                    </span>
                  )}
                </span>
                {showScores ? (
                  <span className="grid shrink-0 grid-cols-[3rem_3rem] gap-1 min-[120rem]:grid-cols-[3.5rem_3.5rem]">
                    {players.map((p) => (
                      <span
                        key={p.id}
                        className={cx(
                          "rounded-plate display grid h-10 place-items-center text-2xl min-[120rem]:h-14 min-[120rem]:text-4xl",
                          p.slot === 1 ? "bg-parsa text-night" : "bg-amir text-night",
                        )}
                      >
                        <span className="sr-only">{p.name} </span>
                        <span>
                          <Digits value={score?.players[p.id]?.total ?? 0} />
                        </span>
                      </span>
                    ))}
                  </span>
                ) : (
                  start && (
                    <LocalDate
                      date={start}
                      className={cx("tabular w-[6.25rem] shrink-0 pr-1 text-right text-sm", cancelled && "line-through")}
                    />
                  )
                )}
              </Link>
            </li>
          );
        })}
    </ol>
  );
}
