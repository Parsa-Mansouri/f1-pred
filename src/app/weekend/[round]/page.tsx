import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Badge } from "@/components/ui/Badge";
import { BottomBar } from "@/components/ui/BottomBar";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import { CheckIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { DoubleToggle } from "@/components/weekend/DoubleToggle";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { CATEGORY_SESSION, type CategoryState, type SessionKind } from "@/lib/types";
import { isOpen, isWaiting, sides, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Weekend" };

const ACTION =
  "rounded-plate inline-flex min-h-12 items-center justify-center px-3 text-center font-bold transition-transform duration-100 active:scale-[0.97]";

export default async function WeekendPage({ params }: PageProps<"/weekend/[round]">) {
  const { season, weekend } = await getWeekend((await params).round);
  const scores = await getScores();
  const { me, them, left, right } = sides(season);
  const base = `/weekend/${weekend.round}`;
  const score = scores.weekends.find((s) => s.weekendId === weekend.id);
  const raceIn = Boolean(weekend.results.race?.length);
  const done = weekendDone(weekend);
  const calledOff = weekend.cancelled ? [] : weekend.sessions.filter((s) => s.cancelled);

  const states = weekendCategories(weekend.hasSprint)
    .map((c) => weekend.categories.find((s) => s.category === c))
    .filter((s): s is CategoryState => Boolean(s));
  const live = states.filter((s) => !s.voided);
  const mine = live.filter((s) => s.lockedBy.includes(me.id)).length;
  const open = live.filter((s) => isOpen(s, season.serverNow));
  const next = open.toSorted((a, b) => Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt))[0];
  const todo = open.find((s) => !s.lockedBy.includes(me.id));
  const firstDeadline = Math.min(...live.map((s) => Date.parse(s.deadlineAt)));
  const doubled = weekend.doubledBy.includes(me.id);
  const otherDouble = season.weekends.find((w) => w.id !== weekend.id && !w.cancelled && w.doubledBy.includes(me.id));
  // The database refuses once you have played anything there, a single P-What roll included.
  const played = (s: CategoryState) => s.lockedBy.includes(me.id) || Boolean(s.picks[me.id]);
  const untouched = !live.some(played);
  const spent = Boolean(otherDouble?.categories.some((s) => !s.voided && (played(s) || !isOpen(s, season.serverNow))));
  const canDouble = !weekend.cancelled && untouched && Date.parse(season.serverNow) < firstDeadline;

  const href = (s: CategoryState) => (s.category === "pwhat" ? `${base}/p-what` : `${base}/pick/${s.category}`);
  const groups = (["sprint", "qualifying", "race"] as SessionKind[])
    .map((kind) => ({ kind, states: states.filter((s) => CATEGORY_SESSION[s.category] === kind) }))
    .filter((g) => g.states.length > 0);

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend)} />
      <PageHeader
        title={weekend.name}
        backHref="/"
        backLabel="Back to the season"
        aside={weekend.cancelled ? <Badge kind="cancelled" /> : score?.provisional && done ? <Badge kind="provisional" /> : undefined}
      />

      <div className="grid grid-cols-2 gap-1 px-4">
        {[left, right].map((player) => (
          <div key={player.id} className={cx("p-3", player.slot === 1 ? "bg-parsa text-night" : "bg-amir text-night")}>
            <p className="truncate font-bold">{player.name}</p>
            <p className="display text-6xl">
              <Digits value={score?.players[player.id]?.total ?? 0} />
            </p>
            <p className="min-h-5 text-sm">{weekend.doubledBy.includes(player.id) ? "Double points" : ""}</p>
          </div>
        ))}
      </div>

      {calledOff.map((s) => (
        <p key={s.kind} className="px-4 pt-3 font-semibold">
          {SESSION_LABEL[s.kind]} cancelled. Its picks score nothing.
        </p>
      ))}

      {!done && (
        <div className="flex min-h-14 items-center justify-between gap-3 px-4 pt-3">
          <div className="min-w-0">
            <p className="font-semibold">
              {mine} of {live.length} locked
            </p>
            {next && <p className="text-sm text-chalk-soft">{SESSION_LABEL[CATEGORY_SESSION[next.category]]} locks in</p>}
          </div>
          {next && (
            <LockCountdown
              key={next.deadlineAt}
              target={next.deadlineAt}
              serverNow={season.serverNow}
              label={`${SESSION_LABEL[CATEGORY_SESSION[next.category]]} locks`}
              className="shrink-0 text-3xl"
            />
          )}
        </div>
      )}

      <div className="flex flex-col gap-5 px-4 py-4">
        {groups.map(({ kind, states: group }) => (
          <section key={kind} aria-labelledby={`group-${kind}`}>
            <h2 id={`group-${kind}`} className="pb-1.5 font-bold">
              {SESSION_LABEL[kind]}
            </h2>
            <ul className="flex flex-col gap-1.5">
              {group.map((s) => (
                <li key={s.category}>
                  <Link
                    href={href(s)}
                    className="rounded-plate grid min-h-14 grid-cols-[1fr_auto_auto] items-center gap-2 bg-lift px-3 shadow-[inset_0_0_0_1px_var(--color-rule)] transition-transform duration-100 active:scale-[0.99]"
                  >
                    <span className={cx("font-semibold", s.voided && "text-chalk-soft line-through")}>{CATEGORY_LABEL[s.category]}</span>
                    {s.voided && <span className="col-span-2 text-sm text-chalk-soft">Cancelled</span>}
                    {!s.voided && [left, right].map((player) => {
                      const locked = s.lockedBy.includes(player.id);
                      const lines = score?.players[player.id]?.lines.filter((l) => l.category === s.category) ?? [];
                      const scored = lines.length > 0 && lines.every((l) => l.outcome !== "pending");
                      const points = lines.reduce((sum, l) => sum + l.points, 0);
                      return (
                        <span
                          key={player.id}
                          className={cx(
                            "rounded-plate grid size-9 place-items-center",
                            !locked
                              ? "shadow-[inset_0_0_0_1px_var(--color-rule)]"
                              : player.slot === 1
                                ? "bg-parsa text-night"
                                : "bg-amir text-night shadow-[inset_0_0_0_1px_var(--color-chalk)]",
                          )}
                        >
                          {scored ? (
                            <span aria-hidden className="display text-2xl">
                              {points}
                            </span>
                          ) : (
                            locked && <CheckIcon />
                          )}
                          <span className="sr-only">
                            {player.name}: {scored ? `${points} ${points === 1 ? "point" : "points"}` : locked ? "locked" : s.closedAt ? "missed" : "not locked yet"}
                          </span>
                        </span>
                      );
                    })}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {(canDouble || (doubled && untouched && open.length === live.length)) && (
        <DoubleToggle weekendId={weekend.id} active={doubled} elsewhere={otherDouble?.name ?? null} spent={spent} />
      )}

      {raceIn ? (
        <BottomBar>
          <Link href={`${base}/evidence`} className={cx(ACTION, "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)]")}>
            See the evidence
          </Link>
          <Link href={`${base}/verdict`} className={cx(ACTION, "bg-chalk text-night")}>
            Give your verdict
          </Link>
        </BottomBar>
      ) : done && !weekend.cancelled ? (
        <BottomBar>
          <Link href={`${base}/evidence`} className={cx(ACTION, "bg-chalk text-night")}>
            See the evidence
          </Link>
        </BottomBar>
      ) : todo ? (
        <BottomBar>
          <Link href={href(todo)} className={cx(ACTION, me.slot === 1 ? "bg-parsa text-night" : "bg-amir text-night")}>
            Pick {CATEGORY_LABEL[todo.category].replace(/^[A-Z](?!-)/, (c) => c.toLowerCase())}
          </Link>
        </BottomBar>
      ) : (
        open.length > 0 && <BottomBar note={`You're all set. ${them.name} has ${live.filter((s) => s.lockedBy.includes(them.id)).length} of ${live.length} locked.`}>{null}</BottomBar>
      )}
    </>
  );
}
