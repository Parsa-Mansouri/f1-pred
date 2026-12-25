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
            a.primary ? "bg-chalk text-night hover:bg-chalk-soft" : "bg-chalk/10 hover:bg-chalk/18",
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
export function Score({ players, scores, doubledBy, verdict, children }: {
  players: Player[];
  scores: Record<string, PlayerWeekendScore> | undefined;
  doubledBy: string[];
  verdict: ReactNode;
  /** What to do next. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-[5vw]">
      <dl className="flex gap-10 lg:gap-[3vw]">
        {players.map((p) => (
          <div key={p.id} className="min-w-0">
            <dt className="flex items-center gap-2 text-chalk-soft lg:text-lg">
              <Dot slot={p.slot} />
              <span className="max-w-[9rem] truncate">{p.name}</span>
            </dt>
            <dd className="big tabular mt-1 text-6xl lg:text-[clamp(4rem,min(7vw,15svh),11rem)]">
              <Digits value={scores?.[p.id]?.total ?? 0} />
            </dd>
            <dd className="min-h-5 text-sm text-chalk-soft">{doubledBy.includes(p.id) ? "Double points" : ""}</dd>
          </div>
        ))}
      </dl>
      <div className="flex min-w-0 flex-col items-start gap-2 lg:gap-3">
        <p className="text-lg font-medium lg:text-2xl">{verdict}</p>
        {children}
      </div>
    </div>
  );
}
