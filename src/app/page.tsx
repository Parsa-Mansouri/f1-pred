import Link from "next/link";
import { countdownTo, currentWeekend, mainAction, titleToPick } from "@/components/home/model";
import { Go, Panel, PickList, Standings } from "@/components/home/hud";
import { PitMenu } from "@/components/home/PitMenu";
import { SignOutLink } from "@/components/home/SignOutLink";
import { sampleGap } from "@/components/season/fixture";
import { SeasonOverview } from "@/components/season/SeasonOverview";
import { calendar, gapSeries, isFinished } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { cx } from "@/components/ui/cx";
import { placeFor } from "@/components/scene/places";
import outlines from "@/data/outlines.json";
import { getCars } from "@/lib/data/cars";
import { getScores, getSeason } from "@/lib/data/season";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { CATEGORY_SESSION } from "@/lib/types";
import { isWaiting, sides } from "@/lib/view";

const map = (location = "") => ({ [location]: outlines[placeFor(location).track as keyof typeof outlines] });

const QUIET = "inline-flex min-h-11 items-center underline decoration-current/30 underline-offset-4 hover:decoration-current";

export default async function Home({ searchParams }: PageProps<"/">) {
  const season = await getSeason(), scores = await getScores();
  const { me, them, left, right } = sides(season);
  const { cars, canSave } = await getCars(season.players);
  const lock = countdownTo(season), weekend = lock?.weekend ?? currentWeekend(season);
  const action = mainAction(season);

  // Development only: ?view=season&sample=24 draws a made-up full season, &sample=0 an empty one.
  const sample = process.env.NODE_ENV === "development" ? (await searchParams).sample : undefined;
  const points = sample === "24" ? sampleGap() : sample === "0" ? [] : gapSeries(season.weekends, scores, left.id, right.id);
  const totals = { left: scores.totals[left.id] ?? 0, right: scores.totals[right.id] ?? 0 };
  const gap = totals.left - totals.right;
  const standing = gap === 0 ? "Level" : `${gap > 0 ? left.name : right.name} +${Math.abs(gap)}`;

  const finished = calendar(season.weekends).filter(isFinished).at(-1);
  const finishedScore = finished && scores.weekends.find((s) => s.weekendId === finished.id);

  // Only who has locked, never what: the other player's picks stay on the server until the reveal.
  const states = lock
    ? weekendCategories(lock.weekend.hasSprint).flatMap((c) => lock.weekend.categories.filter((s) => s.category === c && !s.voided))
    : [];
  const together = states.filter((s) => s.deadlineAt === lock?.state.deadlineAt);
  const what = together.length === 1 ? CATEGORY_LABEL[together[0].category] : lock ? `${SESSION_LABEL[CATEGORY_SESSION[lock.state.category]]} picks` : "";

  const rows = states.map((s) => ({ key: s.category, label: CATEGORY_LABEL[s.category], locked: [me, them].map((p) => s.lockedBy.includes(p.id)) }));

  return (
    <main>
      <LiveRefresh waiting={season.weekends.some((w) => isWaiting(season, w))} />
      <PitMenu
        maps={{ ...map(weekend?.location), ...map(finished?.location) }}
        cars={{ mine: cars[me.id], theirs: cars[them.id], theirName: them.name, canSave }}
        picks={{
          location: weekend?.location,
          title: weekend?.name ?? `${season.season} season`,
          detail: weekend ? `Round ${weekend.round}, ${weekend.location}` : "P22 with Parsa and Amir",
          note: rows.length ? `${rows.filter((r) => r.locked[0]).length} of ${rows.length} locked in` : "Nothing open",
          left: lock && (
            <Panel>
              <p className="text-sm text-chalk-soft">{what} {together.length === 1 ? "locks" : "lock"} in</p>
              <LockCountdown key={lock.state.deadlineAt} target={lock.state.deadlineAt} serverNow={season.serverNow} label={`${what} lock`} className="big mt-1 text-4xl lg:text-[2.75rem]" />
              {lock.allSet && <p className="mt-1 font-medium">You&apos;re all set.</p>}
            </Panel>
          ),
          right: (
            <Panel className="flex flex-col gap-3.5">
              {rows.length > 0 && <PickList rows={rows} players={[me, them]} />}
              {action && <Go href={action.href}>{action.label}</Go>}
              {weekend && action?.href !== `/weekend/${weekend.round}` && <Link href={`/weekend/${weekend.round}`} className={cx(QUIET, "self-center")}>See the whole weekend</Link>}
            </Panel>
          ),
        }}
        season={{ note: standing, page: <SeasonOverview season={season} scores={scores} points={points} /> }}
        last={finished && finishedScore ? {
          location: finished.location,
          title: finished.name,
          detail: `Round ${finished.round}, ${finished.location}`,
          note: finished.name,
          left: (
            <Panel className="lg:min-w-60">
              <p className="text-sm text-chalk-soft">{finishedScore.provisional ? "Points so far" : "Points"}</p>
              <div className="mt-3"><Standings rows={[left, right].map((player) => ({ player, points: finishedScore.players[player.id].total }))} /></div>
            </Panel>
          ),
          right: <Go href={`/weekend/${finished.round}/verdict`}>{finishedScore.provisional ? "Settle the votes" : "See the verdict"}</Go>,
        } : null}
        foot={
          <>
            {titleToPick(season) && <Link href="/season/title" className={QUIET}>Title picks</Link>}
            <Link href={me.isAdmin ? "/admin" : "/admin/log"} className={QUIET}>{me.isAdmin ? "Admin" : "Change log"}</Link>
            <Link href="/credits" className={QUIET}>Credits</Link>
            <SignOutLink className={QUIET} />
          </>
        }
      />
    </main>
  );
}
