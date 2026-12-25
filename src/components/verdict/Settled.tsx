"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import type { Player, PlayerWeekendScore } from "@/lib/types";
import { PlayerName, playerFill } from "./Claim";
import { usePlay } from "./Voting";

/** The end of a weekend: who took it and by how much, with the two bars growing once. */
export function Settled({ title, players, scores, note }: {
  /** Who took the round. */
  title: string;
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  /** What the result rests on. */
  note: string;
}) {
  const play = usePlay();
  const still = useReducedMotion();
  const totals = players.map((p) => scores[p.id]?.total ?? 0);
  const most = Math.max(1, ...totals);
  const gap = Math.abs(totals[0] - totals[1]);
  return (
    <section aria-labelledby="settled" key={play} className="px-5 pt-2 pb-10 lg:grid lg:grid-cols-2 lg:items-end lg:gap-16 lg:px-8 lg:pb-16">
      <div>
        <h2 id="settled" tabIndex={-1} className="big text-[2.5rem] wrap-anywhere shadow-none! outline-none! sm:text-5xl lg:text-7xl 2xl:text-8xl">
          {title}
        </h2>
        <p className="mt-3 text-lg lg:text-2xl">
          {gap === 0 ? `${totals[0]} points each.` : `By ${gap} ${gap === 1 ? "point" : "points"}.`}
        </p>
        <p className="mt-1 max-w-[52ch] text-chalk-soft">{note}</p>
        <Link href="/?view=season" className="inline-flex min-h-11 items-center underline decoration-current/40 underline-offset-4 hover:decoration-current">
          See the season
        </Link>
      </div>
      <dl className="mt-4 flex flex-col gap-4 lg:mt-0 lg:gap-7">
        {players.map((p, i) => (
          <div key={p.id}>
            <dt className="lg:text-lg"><PlayerName player={p} /></dt>
            <dd className="mt-1 flex items-center gap-4">
              <span aria-hidden className="min-w-0 flex-1">
                <motion.span
                  className={cx("block h-3 origin-left rounded-full lg:h-5", playerFill(p))}
                  style={{ width: `${(Math.max(0, totals[i]) / most) * 100}%` }}
                  initial={still ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.7, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
                />
              </span>
              <span className="big tabular w-[3ch] shrink-0 text-right text-5xl lg:text-8xl">
                <Digits value={totals[i]} />
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
