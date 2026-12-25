import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTable } from "@/components/season/CategoryTable";
import { sampleGap } from "@/components/season/fixture";
import { GapChart } from "@/components/season/GapChart";
import { Honours } from "@/components/season/Honours";
import { calendar, categoryStats, gapSeries, isFinished } from "@/components/season/stats";
import { TitleBoard } from "@/components/season/TitleBoard";
import { WeekendList } from "@/components/season/WeekendList";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { BottomBar } from "@/components/ui/BottomBar";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getScores, getSeason } from "@/lib/data/season";
import { sumPoints } from "@/lib/scoring/score";
import { sides } from "@/lib/view";

export const metadata: Metadata = { title: "Season" };

const LINK = "rounded-plate inline-flex min-h-12 items-center justify-center px-5 text-center font-bold transition-transform duration-100 active:scale-[0.97]";

export default async function SeasonPage({ searchParams }: PageProps<"/season">) {
  const season = await getSeason();
  const scores = await getScores();
  const { me, left, right } = sides(season);
  // Development only: ?sample=24 draws a made-up full season in the chart, ?sample=0 the empty page.
  const sample = process.env.NODE_ENV === "development" ? (await searchParams).sample : undefined;

  const weekends = calendar(season.weekends);
  const series =
    sample === "24" ? sampleGap() : sample === "0" ? [] : gapSeries(season.weekends, scores, left.id, right.id);
  const started = sample !== "0" && weekends.some(isFinished);
  const stats = categoryStats(season.weekends, scores, [left.id, right.id]);
  const { title } = season;
  const titlePoints = [left, right].some((p) => sumPoints(scores.title[p.id] ?? []) > 0);
  // The header counts every point; the chart stops at the last finished weekend.
  const underway = weekends.some(
    (w) => !isFinished(w) && Object.values(scores.weekends.find((s) => s.weekendId === w.id)?.players ?? {}).some((p) => p.total > 0),
  );
  const leftOut = [titlePoints && "title pick points", underway && "the weekend still under way"].filter(Boolean).join(" and ");
  const titleOpen =
    title.closedAt === null && title.deadlineAt !== null && Date.parse(season.serverNow) < Date.parse(title.deadlineAt);
  const toPick = titleOpen && !title.lockedBy.includes(me.id);

  return (
    <Screen>
      <LiveRefresh waiting={!title.revealed && title.lockedBy.includes(me.id)} />
      <PageHeader title="Season" backHref="/" backLabel="Back to home" />

      <div className="grid grid-cols-2 gap-1 px-4">
        {[left, right].map((player) => (
          <div key={player.id} className={cx("min-w-0 p-3", player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
            <p className="truncate font-bold">{player.name}</p>
            <p className="display text-6xl">
              <Digits value={scores.totals[player.id] ?? 0} />
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-8 px-4 pt-4 pb-8">
        {series.length > 0 ? (
          <section aria-labelledby="season-gap">
            <h2 id="season-gap" className="display pb-2 text-2xl">The gap</h2>
            <GapChart points={series} slots={Math.max(weekends.length, series.length)} leftName={left.name} rightName={right.name} />
            {leftOut && <p className="text-sm text-ink-soft">The chart leaves out {leftOut}.</p>}
          </section>
        ) : (
          <EmptyState
            title="No finished weekends yet"
            action={
              weekends[0] && (
                <Link href={`/weekend/${weekends[0].round}`} className={cx(LINK, "bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]")}>
                  Go to the {weekends[0].name}
                </Link>
              )
            }
          >
            After the first race you&apos;ll see who leads, what each of you is good at, and the halls of fame and shame.
          </EmptyState>
        )}

        {started && (
          <>
            <section aria-labelledby="season-strengths">
              <h2 id="season-strengths" className="display pb-2 text-2xl">Where the points come from</h2>
              <CategoryTable rows={stats.rows} overall={stats.overall} left={left} right={right} />
              <p className="pt-1 text-sm text-ink-soft">Points include double weekends.</p>
            </section>

            <section aria-labelledby="season-weekends">
              <h2 id="season-weekends" className="display pb-2 text-2xl">Every weekend</h2>
              <WeekendList season={season} scores={scores} left={left} right={right} />
            </section>

            <Honours season={season} />
          </>
        )}

        <section aria-labelledby="season-title">
          <h2 id="season-title" className="display pb-2 text-2xl">Title picks</h2>
          <TitleBoard season={season} />
          <Link href="/season/title" className="rounded-plate inline-flex min-h-11 items-center font-semibold underline underline-offset-4 active:bg-slot">
            Open title picks
          </Link>
        </section>
      </div>

      {toPick && (
        <BottomBar>
          <Link href="/season/title" className={cx(LINK, me.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
            Pick your champions
          </Link>
        </BottomBar>
      )}
    </Screen>
  );
}
