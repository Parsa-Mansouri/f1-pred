"use client";

import Link from "next/link";
import type { Player, PlayerWeekendScore } from "@/lib/types";
import { ScoreBand } from "./ScoreBand";
import { usePlay } from "./Voting";

/** The end of a weekend: the seam slides to the winner's advantage, once. */
export function Settled({ title, players, scores, note }: {
  /** Who took the round. */
  title: string;
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  /** What the result rests on. */
  note: string;
}) {
  const play = usePlay();
  return (
    <section aria-labelledby="settled" key={play}>
      <ScoreBand players={players} scores={scores}>
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
          <div>
            <h2 id="settled" tabIndex={-1} className="display text-4xl wrap-anywhere shadow-none! outline-none! lg:text-6xl">{title}</h2>
            <p className="pt-1 text-sm text-white/80 lg:pt-2 lg:text-base">{note}</p>
          </div>
          <Link href="/?view=season" className="inline-flex min-h-11 shrink-0 items-center font-bold underline underline-offset-4">
            See the season
          </Link>
        </div>
      </ScoreBand>
    </section>
  );
}
