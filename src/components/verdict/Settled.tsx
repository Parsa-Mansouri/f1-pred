"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import { Track } from "@/components/weekend/Track";
import type { Player, PlayerWeekendScore } from "@/lib/types";
import { playerFill } from "./Claim";
import { usePlay } from "./Voting";

/**
 * The end of a weekend, on the road: what you agreed on leads, and the two scores stand quietly to its left.
 * The page's heading says who took it, so nothing here says it again.
 */
export function Settled({ title, players, scores, note, location, agreed = [] }: {
  /** Who took the round. The page's heading says it; this names the board for screen readers. */
  title: string;
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  /** What the result rests on. */
  note: string;
  location: string;
  /** The cars you both named. Without any, the circuit takes their place. */
  agreed?: { key: string; heading: ReactNode; claim: ReactNode }[];
}) {
  const play = usePlay();
  return (
    <section
      id="settled"
      tabIndex={-1}
      aria-label={title}
      key={play}
      className="panels grid gap-8 px-5 pb-8 shadow-none! outline-none! lg:min-h-[calc(100svh-17rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center lg:gap-[3vw] lg:px-8 lg:pb-10"
    >
      <div className="max-lg:order-last">
        <dl className="flex gap-10 lg:gap-[2.5vw]">
          {players.map((p) => (
            <div key={p.id} className="flex min-w-0 flex-col">
              <span aria-hidden className={cx("mb-3 h-1 w-16 rounded-full", playerFill(p))} />
              <dt className="truncate lg:text-xl">{p.name}</dt>
              <dd className="big tabular text-[clamp(3.5rem,5vw,8rem)] leading-none [--digit:0.56em]">
                <Digits value={scores[p.id]?.total ?? 0} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 max-w-[34ch] text-chalk-soft">{note}</p>
        <Link href="/?view=season" className="inline-flex min-h-11 items-center underline decoration-current/40 underline-offset-4 hover:decoration-current">
          See the season
        </Link>
      </div>
      {agreed.length > 0 ? (
        <div className={cx("grid gap-x-4 gap-y-8 lg:gap-x-[2vw]", agreed.length > 1 && "sm:grid-cols-2")}>
          {agreed.map((a) => (
            <div key={a.key} className="flex min-w-0 flex-col">
              <h2 className="mb-3 flex items-center justify-center gap-2 lg:text-2xl">{a.heading}</h2>
              {a.claim}
            </div>
          ))}
        </div>
      ) : (
        <Track location={location} className="h-56 w-full text-chalk lg:h-[min(48svh,40rem)]" />
      )}
    </section>
  );
}
