import Link from "next/link";
import { currentWeekend, mainAction, titleToPick } from "@/components/home/model";
import { Go, Panel, PickList, Standings } from "@/components/home/hud";
import { PitMenu } from "@/components/home/PitMenu";
import { SeasonLines } from "@/components/home/SeasonLines";
import { SignOutLink } from "@/components/home/SignOutLink";
import { calendar, calledOff, gapSeries, isFinished } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { cx } from "@/components/ui/cx";
import track from "@/data/tracks/portimao.json";
import { getScores, getSeason } from "@/lib/data/season";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { CATEGORY_SESSION } from "@/lib/types";
import { isWaiting, nextLock, sides } from "@/lib/view";

/** The circuit seen from above, for the small map. */
function outline() {
  const points: [number, number][] = [];
  for (let i = 0; i < track.centre.length; i += 9) points.push([Math.round(track.centre[i]), Math.round(track.centre[i + 2])]);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), pad = 40;
  const [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  return { points, path: `M${points.map((p) => p.join(" ")).join("L")}Z`, box: `${x} ${y} ${Math.max(...xs) + pad - x} ${Math.max(...ys) + pad - y}` };
}
const MAP = outline();

const QUIET = "inline-flex min-h-11 items-center underline decoration-current/30 underline-offset-4 hover:decoration-current";

export default async function Home() {
  const season = await getSeason(), scores = await getScores();
  const { me, them, left, right } = sides(season);
  const lock = nextLock(season), weekend = lock?.weekend ?? currentWeekend(season);
  const action = mainAction(season);

  const points = gapSeries(season.weekends, scores, left.id, right.id);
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
        track={MAP}
        number={me.slot === 1 ? 22 : 7}
        picks={{
          title: weekend?.name ?? `${season.season} season`,
          detail: weekend ? `Round ${weekend.round}, ${weekend.location}` : "P22 with Parsa and Amir",
          note: rows.length ? `${rows.filter((r) => r.locked[0]).length} of ${rows.length} locked in` : "Nothing open",
          left: lock && (
            <Panel>
              <p className="text-sm text-tarmac-soft">{what} {together.length === 1 ? "locks" : "lock"} in</p>
              <LockCountdown key={lock.state.deadlineAt} target={lock.state.deadlineAt} serverNow={season.serverNow} label={`${what} lock`} className="big mt-1 text-4xl lg:text-[2.75rem]" />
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
        season={{
          title: `${season.season} season`,
          detail: `${season.weekends.filter(isFinished).length} of ${season.weekends.length} weekends finished`,
          note: standing,
          left: (
            <Panel className="lg:min-w-60">
              <p className="text-sm text-tarmac-soft">{gap === 0 ? "Nobody leads" : `${gap > 0 ? left.name : right.name} leads by`}</p>
              <p className="big mt-1 mb-3 text-4xl lg:text-[2.75rem]">{gap === 0 ? "Level" : Math.abs(gap)}</p>
              <Standings rows={[{ player: left, points: totals.left }, { player: right, points: totals.right }]} />
            </Panel>
          ),
          right: (
            <Panel className="flex flex-col gap-3">
              <SeasonLines points={points} rounds={season.weekends.length} names={[left.name, right.name]} />
              <ol aria-label="Weekends" className="grid grid-cols-8 gap-1 lg:grid-cols-12">
                {[...season.weekends].sort((a, b) => a.round - b.round).map((w) => {
                  const score = isFinished(w) ? scores.weekends.find((s) => s.weekendId === w.id) : undefined;
                  const d = score ? score.players[left.id].total - score.players[right.id].total : 0;
                  const won = !score ? null : d === 0 ? "Level" : `${d > 0 ? left.name : right.name} won`;
                  return (
                    <li key={w.id}>
                      <Link
                        href={`/weekend/${w.round}`}
                        aria-label={`Round ${w.round}, ${w.name}${calledOff(w) ? ", cancelled" : won ? `, ${won}` : ""}`}
                        className={cx(
                          "tabular grid h-11 place-items-center rounded-lg text-sm font-medium transition-transform duration-100 active:scale-95 lg:h-7 lg:rounded-md lg:text-xs",
                          !score ? (w.id === weekend?.id ? "bg-white text-[#141a21]" : "bg-white/10 hover:bg-white/20") : d === 0 ? "bg-white/35" : d > 0 ? "bg-parsa text-[#10151b]" : "bg-amir text-[#10151b]",
                        )}
                      >
                        {w.round}
                      </Link>
                    </li>
                  );
                })}
              </ol>
              <Link href="/season" className={cx(QUIET, "self-start text-sm")}>Full standings</Link>
            </Panel>
          ),
        }}
        last={finished && finishedScore ? {
          title: finished.name,
          detail: `Round ${finished.round}, ${finished.location}`,
          note: finished.name,
          left: (
            <Panel className="lg:min-w-60">
              <p className="text-sm text-tarmac-soft">{finishedScore.provisional ? "Points so far" : "Points"}</p>
              <div className="mt-3"><Standings rows={[left, right].map((player) => ({ player, points: finishedScore.players[player.id].total }))} /></div>
            </Panel>
          ),
          right: <Go href={`/weekend/${finished.round}/verdict`}>{finishedScore.provisional ? "Settle the votes" : "See the verdict"}</Go>,
        } : null}
        foot={
          <>
            {titleToPick(season) && <Link href="/season/title" className={QUIET}>Title picks</Link>}
            <Link href={me.isAdmin ? "/admin" : "/admin/log"} className={QUIET}>{me.isAdmin ? "Admin" : "Change log"}</Link>
            <SignOutLink className={QUIET} />
          </>
        }
      />
    </main>
  );
}
