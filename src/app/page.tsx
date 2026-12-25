import Link from "next/link";
import { Halves } from "@/components/home/Halves";
import { LocalDate } from "@/components/home/LocalDate";
import { LockBoard } from "@/components/home/LockBoard";
import { lowerFirst, mainAction, titleToPick } from "@/components/home/model";
import { SeasonList } from "@/components/home/SeasonList";
import { calledOff, isFinished } from "@/components/season/stats";
import { SignOut } from "@/components/home/SignOut";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Screen } from "@/components/shell/Screen";
import { BottomBar } from "@/components/ui/BottomBar";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/EmptyState";
import { getScores, getSeason } from "@/lib/data/season";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { RULES } from "@/lib/scoring/rules";
import { CATEGORY_SESSION } from "@/lib/types";
import { isWaiting, nextLock, sides, weekendDone } from "@/lib/view";

const LINK =
  "rounded-plate inline-flex min-h-12 items-center justify-center px-5 text-center font-bold leading-tight transition-transform duration-100 active:scale-[0.97]";
const QUIET = cx(LINK, "bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]");

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

export default async function Home() {
  const season = await getSeason();
  const scores = await getScores();
  const { me, them, left, right } = sides(season);
  const players = [left, right];

  const running = season.weekends.filter((w) => !calledOff(w));
  const started = running.some((w) => Object.values(w.results).some((r) => r?.length));
  const lock = nextLock(season);
  const over = running.length > 0 && !lock && running.every(weekendDone);
  const action = mainAction(season);

  const halves = players.map((player) => ({
    player,
    total: scores.totals[player.id] ?? 0,
    won: scores.weekends.filter((s) => {
      const weekend = running.find((w) => w.id === s.weekendId);
      const other = players.find((p) => p.id !== player.id)!;
      return weekend && isFinished(weekend) && s.players[player.id].total > s.players[other.id].total;
    }).length,
  }));
  const gap = halves[0].total - halves[1].total;
  const leader = gap > 0 ? left : right;
  const provisional = scores.weekends.some(
    (s) => s.provisional && running.some((w) => w.id === s.weekendId && Object.values(w.results).some((r) => r?.length)),
  );
  // Nobody has won while title picks can still score.
  const { title } = season;
  const toScore = over && title.lockedBy.length > 0 && !(title.championDriverId && title.championConstructorId);
  const final = over && !toScore;
  const standing = !started
    ? "No points yet."
    : gap === 0
      ? final ? "The season ends level." : "All level."
      : `${leader.name} ${final ? "wins by" : "leads by"} ${Math.abs(gap).toLocaleString("en-US")}.`;

  // Everything that locks at the same moment as the next lock.
  const order = lock ? weekendCategories(lock.weekend.hasSprint) : [];
  const together = lock
    ? order.filter((c) =>
        lock.weekend.categories.some((s) => s.category === c && !s.voided && s.deadlineAt === lock.state.deadlineAt),
      )
    : [];
  const lockList = together.map((c, i) => (i ? lowerFirst(CATEGORY_LABEL[c]) : CATEGORY_LABEL[c]));
  const locks =
    together.length > 1
      ? `${SESSION_LABEL[CATEGORY_SESSION[together[0]]]} picks lock`
      : together.length === 1 ? `${CATEGORY_LABEL[together[0]]} locks` : "Picks lock";
  const live = lock?.weekend.categories.filter((s) => !s.voided) ?? [];
  const theirs = order.filter((c) => live.some((s) => s.category === c && s.lockedBy.includes(them.id)));
  const theirLocks =
    theirs.length === 0
      ? `${them.name} hasn't locked anything yet.`
      : theirs.length === live.length
        ? `${them.name} has locked everything.`
        : `${them.name} has locked ${list.format(theirs.map((c) => lowerFirst(CATEGORY_LABEL[c])))}.`;

  return (
    <Screen>
      <LiveRefresh waiting={season.weekends.some((w) => isWaiting(season, w))} />
      <h1 className="sr-only">P22 with Parsa and Amir, {season.season} season</h1>
      <Halves halves={halves} />
      <p className="bg-ink px-4 py-2 text-center text-sm font-semibold text-white wrap-break-word lg:py-2.5 lg:text-lg">
        {standing}
        {provisional && " Some points are provisional."}
        {toScore && " The title picks still have to score."}
      </p>

      {/* From lg the next lock and the calendar stand side by side, with Admin and Sign out under the lock. */}
      <div className="lg:grid lg:grid-cols-[minmax(19rem,27%)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:py-4 lg:gutter 2xl:gap-x-16 2xl:py-8">
      {season.weekends.length === 0 ? (
        <div className="lg:col-span-2">
          <EmptyState title="No weekends yet">The calendar shows up here once it has loaded.</EmptyState>
        </div>
      ) : (
        <>
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {lock ? (
            <section aria-label="Next lock" className="flex flex-col gap-1 px-4 pt-4 lg:@container lg:px-0 lg:pt-0 min-[120rem]:gap-3">
              <p className="text-lg leading-snug font-bold wrap-break-word lg:display lg:text-4xl 2xl:text-5xl">{lock.weekend.name}</p>
              <p className="text-sm lg:text-base min-[120rem]:text-xl">
                {locks} <LocalDate date={lock.state.deadlineAt} format="time" className="tabular font-semibold" />
              </p>
              <LockCountdown
                key={lock.state.deadlineAt}
                target={lock.state.deadlineAt}
                serverNow={season.serverNow}
                label={`${lock.weekend.name}: ${locks}`}
                className="text-6xl lg:text-[length:18cqw]"
              />
              {together.length > 1 && <p className="text-sm text-ink-soft lg:text-base">{list.format(lockList)}</p>}
              {titleToPick(season) && (
                <p className="text-sm font-semibold lg:text-base">
                  You still have to pick your champions, worth {RULES.season.driversChampion + RULES.season.constructorsChampion} points.
                </p>
              )}
              <p className="flex items-start gap-2 pt-1 text-sm wrap-break-word lg:hidden">
                <span
                  aria-hidden
                  className={cx("mt-1 size-3 shrink-0 rounded-[2px]", them.slot === 1 ? "bg-cobalt" : "bg-marigold shadow-[inset_0_0_0_1px_var(--color-ink)]")}
                />
                <span className="min-w-0">{theirLocks}</span>
              </p>
              {/* A wide screen has room for who has locked each pick, not just a sentence. */}
              <LockBoard states={order.flatMap((c) => live.filter((s) => s.category === c))} players={players} />
            </section>
          ) : final && gap !== 0 ? (
            <p className="display px-4 pt-5 text-5xl text-balance wrap-break-word lg:px-0 lg:pt-0 lg:text-6xl">{leader.name} wins the {season.season} season</p>
          ) : (
            <p className="px-4 pt-4 text-lg font-bold lg:px-0 lg:pt-0 lg:text-2xl">{over ? "That's the season." : "Nothing left to lock right now."}</p>
          )}
          </div>

          <section aria-labelledby="weekends" className="flex min-w-0 flex-col gap-2 px-4 pt-6 pb-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-3 lg:p-0">
            <div className="flex items-center justify-between gap-3 lg:justify-start lg:gap-6">
              <h2 id="weekends" className="display text-3xl">Weekends</h2>
              <Link href="/season" className={cx(QUIET, "min-h-11 text-sm hover:bg-slot")}>Season standings</Link>
            </div>
            <SeasonList season={season} scores={scores} players={players} />
          </section>
        </>
      )}

      <div className="flex gap-2 px-4 pb-4 lg:col-start-1 lg:row-start-2 lg:self-start lg:px-0 lg:pt-6 lg:pb-0 lg:*:flex-none">
        <Link href={me.isAdmin ? "/admin" : "/admin/log"} className={cx(QUIET, "flex-1 hover:bg-slot")}>{me.isAdmin ? "Admin" : "Change log"}</Link>
        <SignOut />
      </div>
      </div>

      {action && (
        <BottomBar note={action.note}>
          <Link
            href={action.href}
            className={cx(LINK, "min-h-14 min-w-0 py-2 text-lg wrap-break-word", me.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}
          >
            {action.label}
          </Link>
        </BottomBar>
      )}
    </Screen>
  );
}
