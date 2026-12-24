import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import type { Player } from "@/lib/types";

export interface Half {
  player: Player;
  total: number;
  /** Weekends this player outscored the other. */
  won: number;
}

/** Two pit boards held against each other. Scores face one another across the seam. */
export function Halves({ halves }: { halves: Half[] }) {
  return (
    <section aria-label="Season score" className="grid grid-cols-2">
      {halves.map(({ player, total, won }) => {
        const left = player.slot === 1;
        const slat = cx("border-b-2 px-3", left ? "border-cobalt-deep" : "border-marigold-deep");
        return (
          <div
            key={player.id}
            className={cx(
              "@container flex min-w-0 flex-col pt-[env(safe-area-inset-top)]",
              left ? "bg-cobalt text-right text-white" : "bg-marigold text-left text-ink",
            )}
          >
            <h2 className={cx(slat, "truncate py-2 text-lg leading-7 font-bold")}>{player.name}</h2>
            <p className={cx(slat, "display py-3 text-[length:min(36cqw,7rem)] whitespace-nowrap")}>
              <span aria-hidden>
                <Digits value={total.toLocaleString("en-US")} />
              </span>
              <span className="sr-only">{total} points</span>
            </p>
            <p className="tabular px-3 py-1.5 text-sm font-semibold">
              {won} {won === 1 ? "weekend" : "weekends"} won
            </p>
          </div>
        );
      })}
    </section>
  );
}
