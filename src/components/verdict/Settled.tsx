"use client";

import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Player, PlayerWeekendScore } from "@/lib/types";
import { usePlay } from "./Voting";

/** The end of a weekend: the two totals slide in from their own sides, once. */
export function Settled({ title, players, scores, note }: {
  /** Who took the round. */
  title: string;
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  /** What the result rests on. */
  note: string;
}) {
  const totals = players.map((p) => scores[p.id]?.total ?? 0);
  const play = usePlay();
  return (
    <section aria-labelledby="settled" className="px-4 pb-2">
      <div key={play} className="grid grid-cols-2 gap-1 overflow-hidden">
        {players.map((p, i) => (
          <div
            key={p.id}
            className={cx(
              "ease-out-strong p-3 transition-[translate,opacity] duration-500 motion-reduce:transition-none",
              "motion-safe:starting:opacity-0",
              p.slot === 1
                ? "bg-cobalt text-white motion-safe:starting:-translate-x-full"
                : "bg-marigold text-right text-ink motion-safe:starting:translate-x-full",
            )}
          >
            <p className="truncate font-bold">{p.name}</p>
            <p className="display text-7xl">{totals[i]}</p>
          </div>
        ))}
      </div>
      <h2 id="settled" tabIndex={-1} className="display pt-3 text-4xl shadow-none! outline-none! wrap-anywhere">{title}</h2>
      <p className="text-sm text-ink-soft">{note}</p>
      <Link href="/season" className="inline-flex min-h-11 items-center text-sm font-bold underline">
        See the season
      </Link>
    </section>
  );
}
