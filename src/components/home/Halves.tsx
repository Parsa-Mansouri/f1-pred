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
        const slat = cx("border-b-2 px-3 lg:border-b-0", left ? "border-cobalt-deep" : "border-marigold-deep");
        return (
          <div
            key={player.id}
            className={cx(
              "@container flex min-w-0 flex-col pt-[env(safe-area-inset-top)]",
              // From lg the name moves to the outer edge and the score stays on the seam.
              "lg:grid lg:grid-rows-2 lg:gap-x-4 lg:border-b-8 lg:py-4 2xl:py-6",
              left
                ? "bg-cobalt text-right text-white lg:grid-cols-[minmax(0,1fr)_auto] lg:border-cobalt-deep lg:pr-5 lg:pl-10 2xl:pl-16"
                : "bg-marigold text-left text-ink lg:grid-cols-[auto_minmax(0,1fr)] lg:border-marigold-deep lg:pr-10 lg:pl-5 2xl:pr-16",
            )}
          >
            <h2 className={cx(slat, "truncate py-2 text-lg leading-7 font-bold lg:display lg:row-start-1 lg:self-end lg:px-0 lg:py-1 lg:text-[length:11cqw]", left ? "lg:col-start-1 lg:text-left" : "lg:col-start-2 lg:text-right")}>{player.name}</h2>
            <p className={cx(slat, "display py-3 text-[length:min(36cqw,7rem)] whitespace-nowrap lg:row-span-2 lg:row-start-1 lg:self-center lg:px-0 lg:py-0 lg:text-[length:min(30cqw,32svh)]", left ? "lg:col-start-2" : "lg:col-start-1")}>
              <span aria-hidden>
                <Digits value={total.toLocaleString("en-US")} />
              </span>
              <span className="sr-only">{total} points</span>
            </p>
            <p className={cx("tabular px-3 py-1.5 text-sm font-semibold lg:row-start-2 lg:self-start lg:px-0 lg:text-xl 2xl:text-2xl", left ? "lg:col-start-1 lg:text-left" : "lg:col-start-2 lg:text-right")}>
              {won} {won === 1 ? "weekend" : "weekends"} won
            </p>
          </div>
        );
      })}
    </section>
  );
}
