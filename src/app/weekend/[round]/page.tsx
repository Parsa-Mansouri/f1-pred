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
import { isOpen, isWaiting, sides } from "@/lib/view";

export const metadata: Metadata = { title: "Weekend" };

const ACTION =
  "rounded-plate inline-flex min-h-12 items-center justify-center px-5 text-center font-bold transition-transform duration-100 active:scale-[0.97]";

export default async function WeekendPage({ params }: PageProps<"/weekend/[round]">) {
  const { season, weekend } = await getWeekend((await params).round);
  const scores = await getScores();
  const { me, them, left, right } = sides(season);
  const base = `/weekend/${weekend.round}`;
  const score = scores.weekends.find((s) => s.weekendId === weekend.id);
  const raceIn = Boolean(weekend.results.race?.length);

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
  const canDouble = !weekend.cancelled && mine === 0 && Date.parse(season.serverNow) < firstDeadline;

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
        aside={weekend.cancelled ? <Badge kind="cancelled" /> : score?.provisional && raceIn ? <Badge kind="provisional" /> : undefined}
      />

      <div className="grid grid-cols-2 gap-1 px-4">
        {[left, right].map((player) => (
          <div key={player.id} className={cx("p-3", player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
            <p className="truncate font-bold">{player.name}</p>
            <p className="display text-6xl">
              <Digits value={score?.players[player.id]?.total ?? 0} />
            </p>
            <p className="min-h-5 text-sm">{weekend.doubledBy.includes(player.id) ? "Double points" : ""}</p>
          </div>
        ))}
      </div>

      <div className="flex min-h-14 items-center justify-between gap-3 px-4 pt-3">
        <p className="font-semibold">
          {mine} of {live.length} locked
        </p>
        {next && (
          <p className="flex items-baseline gap-2 text-sm text-ink-soft">
            {SESSION_LABEL[CATEGORY_SESSION[next.category]]} locks in
            <LockCountdown
              key={next.deadlineAt}
              target={next.deadlineAt}
              serverNow={season.serverNow}
              label={`${SESSION_LABEL[CATEGORY_SESSION[next.category]]} locks`}
              className="text-2xl text-ink"
            />
          </p>
        )}
      </div>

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
                    className="rounded-plate grid min-h-14 grid-cols-[1fr_auto_auto] items-center gap-2 bg-white px-3 shadow-[inset_0_0_0_1px_var(--color-edge)] transition-transform duration-100 active:scale-[0.99]"
                  >
                    <span className={cx("font-semibold", s.voided && "text-ink-soft line-through")}>{CATEGORY_LABEL[s.category]}</span>
                    {[left, right].map((player) => {
                      const locked = s.lockedBy.includes(player.id);
                      const lines = score?.players[player.id]?.lines.filter((l) => l.category === s.category) ?? [];
                      const scored = !s.voided && lines.length > 0 && lines.every((l) => l.outcome !== "pending");
                      const points = lines.reduce((sum, l) => sum + l.points, 0);
                      return (
                        <span
                          key={player.id}
                          className={cx(
                            "rounded-plate grid size-9 place-items-center",
                            !locked
                              ? "shadow-[inset_0_0_0_1px_var(--color-edge)]"
                              : player.slot === 1
                                ? "bg-cobalt text-white"
                                : "bg-marigold text-ink shadow-[inset_0_0_0_1px_var(--color-ink)]",
                          )}
                        >
                          {scored && raceIn ? (
                            <span aria-hidden className="display text-2xl">
                              {points}
                            </span>
                          ) : (
                            locked && <CheckIcon />
                          )}
                          <span className="sr-only">
                            {player.name}: {s.voided ? "cancelled" : scored && raceIn ? `${points} points` : locked ? "locked" : s.closedAt ? "missed" : "not locked yet"}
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

      {(canDouble || (doubled && mine === 0 && open.length === live.length)) && (
        <DoubleToggle weekendId={weekend.id} active={doubled} elsewhere={otherDouble?.name ?? null} player={me.slot} />
      )}

      {raceIn ? (
        <BottomBar>
          <Link href={`${base}/evidence`} className={cx(ACTION, "bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]")}>
            See the evidence
          </Link>
          <Link href={`${base}/verdict`} className={cx(ACTION, "bg-ink text-white")}>
            Give your verdict
          </Link>
        </BottomBar>
      ) : todo ? (
        <BottomBar>
          <Link href={href(todo)} className={cx(ACTION, me.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
            Pick {CATEGORY_LABEL[todo.category].replace(/^[A-Z](?!-)/, (c) => c.toLowerCase())}
          </Link>
        </BottomBar>
      ) : (
        open.length > 0 && <BottomBar note={`You're all set. ${them.name} has ${live.filter((s) => s.lockedBy.includes(them.id)).length} of ${live.length} locked.`}>{null}</BottomBar>
      )}
    </>
  );
}
