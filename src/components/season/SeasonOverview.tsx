import Link from "next/link";
import { titleToPick } from "@/components/home/model";
import { cx } from "@/components/ui/cx";
import { RULES } from "@/lib/scoring/rules";
import { sumPoints } from "@/lib/scoring/score";
import type { SeasonBundle, SeasonScore } from "@/lib/types";
import { constructorMap, driverMap, sides } from "@/lib/view";
import { Band } from "./Band";
import { CategoryTable } from "./CategoryTable";
import { Honours } from "./Honours";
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
    <Band raised title="Title picks" answer={result ? `Champions: ${result}.` : `Your champions for the year. Each right one is worth ${RULES.season.driversChampion} points.`}>
      <dl className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        {[left, right].map((player) => {
          const pick = title.picks[player.id];
          const parts = pick && [
            { text: driverName(pick.driverId), hit: title.championDriverId === pick.driverId },
            { text: teamName(pick.constructorId), hit: title.championConstructorId === pick.constructorId },
          ];
          return (
            <div key={player.id} className={cx("border-l-4 pl-5 lg:pl-7", player.slot === 1 ? "border-parsa" : "border-amir")}>
              <dt className="text-tarmac-soft">{player.name}</dt>
              <dd className="mt-1">
                {parts
                  ? parts.map(({ text, hit }, i) => (
                      <span key={text} className={cx("block", i === 0 ? "big text-3xl lg:text-5xl" : "mt-1.5 text-lg lg:text-xl")}>{text}{hit && <span className="text-tarmac-soft">, right</span>}</span>
                    ))
                  : <span className="big block text-3xl text-tarmac-soft lg:text-5xl">{title.lockedBy.includes(player.id) ? "Locked" : title.closedAt ? "Missed the deadline" : "Not locked yet"}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <Link href="/season/title" className={cx(LINK, "mt-6")}>{titleToPick(season) ? "Pick your champions" : "Open title picks"}</Link>
    </Band>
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
    <>
      <div className="px-5 pt-1 pb-10 lg:px-8 lg:pt-5 lg:pb-12">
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
      </div>

      <WeekendList season={season} scores={scores} left={left} right={right} />
      {points.length > 0 && <CategoryTable rows={stats.rows} overall={stats.overall} left={left} right={right} />}
      <TitlePicks season={season} />
      <Honours season={season} />
    </>
  );
}
