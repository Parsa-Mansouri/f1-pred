import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import { Seam } from "@/components/ui/Seam";
import type { Player, PlayerWeekendScore } from "@/lib/types";

/** The weekend's score across the whole screen, with one line that says where it stands. */
export function ScoreBand({ players, scores, children }: {
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  children: ReactNode;
}) {
  const totals = players.map((p) => scores[p.id]?.total ?? 0);
  const [left, right] = players.map((p, i) => (
    <div
      key={p.id}
      className={cx("px-3 py-3 lg:flex lg:items-center lg:justify-between lg:gap-6 lg:px-10 lg:py-5 2xl:px-16", i === 0 ? "lg:pr-4 2xl:pr-4" : "lg:flex-row-reverse lg:pl-4 2xl:pl-4")}
    >
      <p className="truncate text-lg font-bold lg:min-w-0 lg:font-display lg:text-[clamp(3rem,5vw,7rem)] lg:leading-none lg:font-extrabold">{p.name}</p>
      <p className="display text-7xl lg:shrink-0 lg:text-[clamp(8rem,13vw,17rem)] lg:leading-[0.82]">
        <Digits value={totals[i]} />
      </p>
    </div>
  ));
  return (
    <>
      <Seam left={left} right={right} scores={[totals[0], totals[1]]} />
      <div className="gutter bg-chalk py-3 text-night lg:py-5">{children}</div>
    </>
  );
}
