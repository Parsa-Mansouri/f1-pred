import Link from "next/link";
import { currentWeekend, mainAction, titleToPick } from "@/components/home/model";
import { Go, PitMenu } from "@/components/home/PitMenu";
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

const QUIET = "inline-flex min-h-11 items-center underline decoration-tarmac/30 underline-offset-4 hover:decoration-tarmac";

function Row({ name, colour, value }: { name: string; colour: string; value: number }) {
  return (
    <p className="flex items-center gap-3 text-xl font-semibold lg:text-2xl">
      <span aria-hidden className={cx("h-6 w-1.5", colour)} />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="tabular">{value}</span>
    </p>
  );
}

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

  return (
    <main>
      <LiveRefresh waiting={season.weekends.some((w) => isWaiting(season, w))} />
      <PitMenu
        track={MAP}
        number={me.slot === 1 ? 22 : 7}
        header={
          <>
            <h1 className="wide text-[2rem] text-balance lg:text-[clamp(2.1rem,2.35vw,3.6rem)]">{weekend?.name ?? `${season.season} season`}</h1>
            <p className="mt-1 text-tarmac-soft lg:mt-2 lg:text-lg">
              {weekend ? `Round ${weekend.round} of ${season.weekends.length}, ${weekend.location}` : "P22 with Parsa and Amir"}
            </p>
          </>
        }
        picks={{
          left: lock && (
            <>
              <p className="lg:text-xl">{what} {together.length === 1 ? "locks" : "lock"} in</p>
              <LockCountdown key={lock.state.deadlineAt} target={lock.state.deadlineAt} serverNow={season.serverNow} label={`${what} lock`} className="mt-1 text-5xl lg:text-8xl" />
            </>
          ),
          right: (
            <div className="flex flex-col gap-4">
            {states.length > 0 && (
              <table className="w-full max-lg:hidden">
                <thead className="text-left text-base text-tarmac-soft">
                  <tr><th className="font-normal"><span className="sr-only">Pick</span></th><th className="w-20 text-center font-normal">You</th><th className="w-20 text-center font-normal">{them.name}</th></tr>
                </thead>
                <tbody>
                  {states.map((s) => (
                    <tr key={s.category}>
                      <th scope="row" className="text-left font-medium">{CATEGORY_LABEL[s.category]}</th>
                      {[me, them].map((p) => {
                        const locked = s.lockedBy.includes(p.id);
                        return (
                          <td key={p.id}>
                            <span className={cx("mx-auto block size-4 rounded-full", locked ? (p.slot === 1 ? "bg-parsa" : "bg-amir") : "shadow-[inset_0_0_0_2px_rgb(255_255_255/0.6)]")} />
                            <span className="sr-only">{locked ? "Locked" : "Not locked"}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {action && <Go href={action.href}>{action.label}</Go>}
            {weekend && action?.href !== `/weekend/${weekend.round}` && <Link href={`/weekend/${weekend.round}`} className={cx(QUIET, "self-center")}>See the whole weekend</Link>}
            </div>
          ),
        }}
        season={{
          left: (
            <>
              <p className="wide text-5xl lg:text-8xl">{standing}</p>
              <div className="mt-3 flex flex-col gap-1 lg:max-w-sm">
                <Row name={left.name} colour="bg-parsa" value={totals.left} />
                <Row name={right.name} colour="bg-amir" value={totals.right} />
              </div>
            </>
          ),
          right: (
            <div className="flex flex-col gap-3">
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
                        "tabular grid h-11 lg:h-10 place-items-center text-base font-semibold transition-transform duration-100 active:scale-95",
                        !score ? (w.id === weekend?.id ? "bg-white text-[#141a21]" : "bg-white/12 hover:bg-white/22") : d > 0 ? "bg-parsa text-[#141a21]" : d < 0 ? "bg-amir text-[#141a21]" : "bg-white/35",
                      )}
                    >
                      {w.round}
                    </Link>
                  </li>
                );
              })}
            </ol>
              <Link href="/season" className={cx(QUIET, "self-start lg:self-end")}>Full standings</Link>
            </div>
          ),
        }}
        last={finished && finishedScore ? {
          left: (
            <>
              <p className="lg:text-xl">{finished.name}{finishedScore.provisional && ", some points still to settle"}</p>
              <div className="mt-2 flex flex-col gap-1 lg:max-w-sm">
                {[left, right].map((p) => <Row key={p.id} name={p.name} colour={p.slot === 1 ? "bg-parsa" : "bg-amir"} value={finishedScore.players[p.id].total} />)}
              </div>
            </>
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
