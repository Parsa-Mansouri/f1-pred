import Link from "next/link";
import { titleToPick } from "@/components/home/model";
import { cx } from "@/components/ui/cx";
import { RULES } from "@/lib/scoring/rules";
import { sumPoints } from "@/lib/scoring/score";
import type { SeasonBundle, SeasonScore } from "@/lib/types";
import { constructorMap, driverMap, sides } from "@/lib/view";
import { CategoryTable } from "./CategoryTable";
import { HEADING, Honours } from "./Honours";
import { SeasonChart } from "./SeasonChart";
import { calendar, categoryStats, isFinished, type GapPoint } from "./stats";
import { WeekendList } from "./WeekendList";

const LINK = "inline-flex min-h-11 items-center underline decoration-current/30 underline-offset-4 hover:decoration-current";

/** Champions picked before the year began. A pick the bundle left out only shows as locked. */
function TitlePicks({ season }: { season: SeasonBundle }) {
  const { left, right } = sides(season), { title } = season;
  const drivers = driverMap(season), teams = constructorMap(season);
  const driverName = (id: string | null | undefined) => { const d = id ? drivers.get(id) : undefined; return d && `${d.firstName} ${d.lastName}`; };
  const teamName = (id: string | null | undefined) => (id ? teams.get(id)?.name : undefined);
  const result = [driverName(title.championDriverId), teamName(title.championConstructorId)].filter(Boolean).join(" and ");
  return (
    <section>
      <h2 className={HEADING}>Title picks</h2>
      <dl>
        {[left, right].map((player) => {
          const pick = title.picks[player.id];
          const parts = pick && [
            { text: driverName(pick.driverId), hit: title.championDriverId === pick.driverId },
            { text: teamName(pick.constructorId), hit: title.championConstructorId === pick.constructorId },
          ];
          return (
            <div key={player.id} className="flex min-h-11 items-center justify-between gap-4 border-t border-white/10 py-2">
              <dt className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className={cx("size-2 shrink-0 rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} />
                <span className="truncate">{player.name}</span>
              </dt>
              <dd className="text-right leading-snug">
                {parts
                  ? parts.map(({ text, hit }) => <span key={text} className="block">{text}{hit && <span className="text-tarmac-soft">, right</span>}</span>)
                  : <span className="text-tarmac-soft">{title.lockedBy.includes(player.id) ? "Locked" : title.closedAt ? "Missed the deadline" : "Not locked yet"}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="border-t border-white/10 pt-3 text-sm text-tarmac-soft">
        {result ? `Champions: ${result}.` : `Each right champion is worth ${RULES.season.driversChampion} points.`}
      </p>
      <Link href="/season/title" className={cx(LINK, "text-sm")}>{titleToPick(season) ? "Pick your champions" : "Open title picks"}</Link>
    </section>
  );
}

/** The whole year on one page: the graph first, then everything behind it. */
export function SeasonOverview({ season, scores, points }: { season: SeasonBundle; scores: SeasonScore; points: GapPoint[] }) {
  const { left, right } = sides(season);
  const weekends = calendar(season.weekends);
  const title = `${season.season} season`, detail = `${weekends.filter(isFinished).length} of ${weekends.length} weekends finished`;
  const stats = categoryStats(season.weekends, scores, [left.id, right.id]);

  // The graph stops at the last finished weekend, so say what the totals elsewhere add to it.
  const underway = weekends.some(
    (w) => !isFinished(w) && Object.values(scores.weekends.find((s) => s.weekendId === w.id)?.players ?? {}).some((p) => p.total > 0),
  );
  const titlePoints = [left, right].some((p) => sumPoints(scores.title[p.id] ?? []) > 0);
  const leftOut = [titlePoints && "title pick points", underway && "the weekend still under way"].filter(Boolean).join(" and ");

  return (
    <div className="px-5 pt-1 pb-12 lg:px-8 lg:pt-5">
      {points.length > 0 ? (
        <SeasonChart title={title} detail={detail} points={points} leftName={left.name} rightName={right.name} />
      ) : (
        <div className="flex min-h-[50svh] flex-col">
          <h1 className="big text-[1.6rem] lg:text-[clamp(1.75rem,1.75vw,2.6rem)]">{title}</h1>
          <div className="my-auto max-w-md">
            <p className="text-lg font-semibold">No finished weekends yet</p>
            <p className="mt-1 text-tarmac-soft">Your two lines start here after the first race.</p>
            {weekends[0] && <Link href={`/weekend/${weekends[0].round}`} className={LINK}>Go to the {weekends[0].name}</Link>}
          </div>
        </div>
      )}
      {points.length > 0 && leftOut && <p className="mt-4 text-sm text-tarmac-soft">The graph leaves out {leftOut}.</p>}

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:mt-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] 2xl:gap-x-24 min-[100rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <section className="lg:row-span-2 min-[100rem]:row-span-1">
          <h2 className={HEADING}>Every weekend</h2>
          <WeekendList season={season} scores={scores} points={points} left={left} right={right} />
        </section>
        <section>
          <h2 className={HEADING}>Where the points come from</h2>
          <CategoryTable rows={stats.rows} overall={stats.overall} left={left} right={right} />
        </section>
        <div className="flex flex-col gap-12">
          <TitlePicks season={season} />
          <Honours season={season} />
        </div>
      </div>
    </div>
  );
}
