import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import type { Player, PlayerWeekendScore } from "@/lib/types";

export interface WeekendAction {
  href: string;
  label: string;
  primary?: boolean;
}

/** The same links twice over: beside the answer on a wide screen, at the thumb on a phone. */
export function Actions({ actions, className }: { actions: WeekendAction[]; className?: string }) {
  return (
    <div className={cx("flex gap-2", className)}>
      {actions.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          className={cx(
            "ease-out-strong inline-flex min-h-12 items-center justify-center rounded-full px-3 text-center min-[24rem]:px-4 lg:px-6 font-medium leading-tight transition-[transform,background-color] duration-150 active:scale-[0.97]",
            a.primary ? "bg-chalk text-night hover:bg-chalk-soft" : "bg-white/10 hover:bg-white/18",
          )}
        >
          {a.label}
        </Link>
      ))}
    </div>
  );
}

const Dot = ({ slot }: { slot: Player["slot"] }) => (
  <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", slot === 1 ? "bg-parsa" : "bg-amir")} />
);

/** The weekend's points, large, with one line saying who is ahead. */
export function Score({ players, scores, doubledBy, verdict }: {
  players: Player[];
  scores: Record<string, PlayerWeekendScore> | undefined;
  doubledBy: string[];
  verdict: ReactNode;
}) {
  return (
    <div>
      <dl className="flex gap-10 lg:gap-20">
        {players.map((p) => (
          <div key={p.id} className="min-w-0">
            <dt className="flex items-center gap-2 text-chalk-soft lg:text-lg">
              <Dot slot={p.slot} />
              <span className="max-w-[9rem] truncate">{p.name}</span>
            </dt>
            <dd className="big tabular mt-1 text-6xl lg:text-9xl">
              <Digits value={scores?.[p.id]?.total ?? 0} />
            </dd>
            <dd className="min-h-5 text-sm text-chalk-soft">{doubledBy.includes(p.id) ? "Double points" : ""}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-lg font-medium lg:text-2xl">{verdict}</p>
    </div>
  );
}

/** Who has locked what: one segment for every pick this weekend, filled once it is locked. */
export function LockMeters({ players, locks, doubledBy, points }: {
  players: Player[];
  /** One entry per live category: the ids that have locked it. */
  locks: string[][];
  doubledBy: string[];
  /** Given once something has scored. */
  points?: Record<string, number>;
}) {
  return (
    <dl className="grid max-w-xl gap-3">
      {players.map((p) => {
        const count = locks.filter((ids) => ids.includes(p.id)).length;
        return (
          <div key={p.id}>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="flex min-w-0 items-center gap-2">
                <Dot slot={p.slot} />
                <span className="truncate font-medium">{p.name}</span>
                {doubledBy.includes(p.id) && <span className="shrink-0 text-sm text-chalk-soft">Double points</span>}
              </dt>
              <dd className="tabular shrink-0 text-sm text-chalk-soft">
                {count} of {locks.length} locked
                {points && `, ${points[p.id] ?? 0} ${points[p.id] === 1 ? "point" : "points"}`}
              </dd>
            </div>
            <dd aria-hidden className="mt-1.5 flex gap-1">
              {locks.map((ids, i) => (
                <span
                  key={i}
                  className={cx("h-2 flex-1 rounded-full", !ids.includes(p.id) ? "bg-lift-2" : p.slot === 1 ? "bg-parsa" : "bg-amir")}
                />
              ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
