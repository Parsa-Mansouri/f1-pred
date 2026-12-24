import { cx } from "@/components/ui/cx";
import type { Player, PlayerWeekendScore } from "@/lib/types";

/** The end of a weekend: the two totals slide in from their own sides, once. */
export function Settled({ round, players, scores, provisional }: {
  round: number;
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  provisional: boolean;
}) {
  const totals = players.map((p) => scores[p.id]?.total ?? 0);
  const best = Math.max(...totals);
  const winners = players.filter((_, i) => totals[i] === best);
  return (
    <section aria-labelledby="settled" className="px-4 pb-2">
      <div className="grid grid-cols-2 gap-1 overflow-hidden">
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
      <h2 id="settled" className="display pt-3 text-3xl wrap-break-word">
        {winners.length === 1 ? `${winners[0].name} takes round ${round}` : `Round ${round} is a draw`}
      </h2>
      <p className="text-sm text-ink-soft">
        {provisional
          ? "Everything is judged. Points can still change after the next-day recheck."
          : "Everything is judged. This one is in the books."}
      </p>
    </section>
  );
}
