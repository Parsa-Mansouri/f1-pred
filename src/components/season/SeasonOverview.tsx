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
import { TitleTile } from "./TitleTiles";
import { calendar, categoryStats, isFinished, type GapPoint } from "./stats";
import { WeekendList } from "./WeekendList";

const LINK = "inline-flex min-h-11 items-center underline decoration-current/30 underline-offset-4 hover:decoration-current";

/** Champions picked before the year began, each car on its team's colour. */
function TitlePicks({ season, raised }: { season: SeasonBundle; raised: boolean }) {
  const { left, right } = sides(season), { title } = season;
  const driver = title.championDriverId ? driverMap(season).get(title.championDriverId) : undefined;
  const team = title.championConstructorId ? constructorMap(season).get(title.championConstructorId) : undefined;
  const result = [driver && `${driver.firstName} ${driver.lastName}`, team?.name].filter(Boolean).join(" and ");
  return (
    <Band raised={raised} title="Title picks" answer={result ? `Champions: ${result}.` : `Your champions for the year. Each right one is worth ${RULES.season.driversChampion} points.`}>
      <dl className="grid grid-cols-2 gap-3 lg:gap-10">
        {[left, right].map((player) => (
          <div key={player.id} className="grid min-w-0 content-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
            <dt className="sr-only">{player.name}</dt>
            <dd className="contents">
              <TitleTile season={season} player={player} kind="driver" className="h-52 lg:h-80" />
              <TitleTile season={season} player={player} kind="team" className="h-40 lg:h-80" />
            </dd>
          </div>
        ))}
      </dl>
      <Link href="/season/title" className={cx(LINK, "mt-6")}>{titleToPick(season) ? "Pick your champions" : "Open title picks"}</Link>
    </Band>
  );
}

/** The whole year on one page: the graph on the road first, then everything behind it. */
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

  const charted = points.length > 0;

  return (
    <>
      {/* On a wide screen it fills the screen, with the next heading just showing below. */}
      <section className="asphalt flex flex-col px-5 pt-5 pb-7 lg:h-[calc(100svh-9rem)] lg:min-h-[36rem] lg:px-8 lg:pt-8">
        {charted ? (
          <>
            <SeasonChart title={title} detail={detail} points={points} leftName={left.name} rightName={right.name} />
            {leftOut && <p className="mt-3 text-sm text-chalk-soft">The graph leaves out {leftOut}.</p>}
          </>
        ) : (
          <div className="flex min-h-[55svh] flex-1 flex-col lg:min-h-0">
            <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">{title}</h1>
            <p className="mt-1.5 text-chalk-soft lg:mt-3 lg:text-lg">{detail}</p>
            {/* An empty grid: two boxes waiting for round one. */}
            <div aria-hidden className="mx-auto mt-auto flex w-full max-w-2xl justify-center gap-[12%] pt-8">
              {[left, right].map((p, i) => (
                <div key={p.id} className={cx("flex h-28 w-2/5 flex-col items-center border-3 border-b-0 border-chalk/60 pt-4 lg:h-48", i === 1 && "mt-6 lg:mt-12")}>
                  <span className={cx("h-2 w-12 rounded-full", i === 0 ? "bg-parsa" : "bg-amir")} />
                  <span className="mt-3 max-w-full truncate px-2 text-lg">{p.name}</span>
                </div>
              ))}
            </div>
            <div className="mx-auto mt-6 max-w-md text-center lg:mt-auto">
              <p className="text-lg font-medium">No finished weekends yet</p>
              <p className="mt-1 text-chalk-soft">Your two lines start here after the first race.</p>
              {weekends[0] && <Link href={`/weekend/${weekends[0].round}`} className={LINK}>Go to the {weekends[0].name}</Link>}
            </div>
          </div>
        )}
      </section>

      <WeekendList season={season} scores={scores} left={left} right={right} />
      {charted && <CategoryTable rows={stats.rows} overall={stats.overall} left={left} right={right} />}
      <TitlePicks season={season} raised={!charted} />
      <Honours season={season} raised={charted} />
    </>
  );
}
