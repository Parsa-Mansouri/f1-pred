import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Player, SeasonBundle, SeasonScore, WeekendBundle } from "@/lib/types";
import { calledOff, doubleState, isFinished } from "./stats";

function doubleText(season: SeasonBundle, player: Player): string {
  const state = doubleState(season, player.id);
  if (state.kind === "unused") return `${player.name} still has their double to play.`;
  return state.kind === "set"
    ? `${player.name} has their double set on the ${state.weekend.name}.`
    : `${player.name} played their double on the ${state.weekend.name}.`;
}

/** A weekend has a score to show once anything in it has been decided. */
const hasScore = (weekend: WeekendBundle, scores: SeasonScore) =>
  isFinished(weekend) ||
  Object.values(scores.weekends.find((s) => s.weekendId === weekend.id)?.players ?? {}).some((p) =>
    p.lines.some((l) => l.outcome === "exact" || l.outcome === "near" || l.outcome === "miss"),
  );

export function WeekendList({ season, scores, left, right }: {
  season: SeasonBundle;
  scores: SeasonScore;
  left: Player;
  right: Player;
}) {
  return (
    <>
      {[left, right].map((player) => (
        <p key={player.id} className="wrap-break-word">{doubleText(season, player)}</p>
      ))}
      <div aria-hidden className="grid grid-cols-[2rem_1fr_4rem_4rem] items-end gap-1 px-2 pt-3 pb-1 text-center text-xs leading-tight font-bold">
        <span />
        <span />
        <span className="line-clamp-2 wrap-break-word">{left.name}</span>
        <span className="line-clamp-2 wrap-break-word">{right.name}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {season.weekends.toSorted((a, b) => a.round - b.round).map((weekend) => {
          const score = scores.weekends.find((s) => s.weekendId === weekend.id);
          const cancelled = calledOff(weekend);
          const scored = !cancelled && hasScore(weekend, scores);
          return (
            <li key={weekend.id}>
              <Link
                href={`/weekend/${weekend.round}`}
                className="rounded-plate grid min-h-14 grid-cols-[2rem_1fr_4rem_4rem] items-center gap-1 bg-white px-2 py-1 shadow-[inset_0_0_0_1px_var(--color-edge)] transition-transform duration-100 active:scale-[0.99]"
              >
                <span className="display text-center text-2xl text-ink-soft">
                  <span className="sr-only">Round </span>
                  {weekend.round}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className={cx("block font-semibold wrap-break-word", cancelled && "text-ink-soft line-through")}>
                    {weekend.name.replace(/ Grand Prix$/, "")}
                  </span>
                  {(cancelled || (scored && score?.provisional)) && (
                    <span className="block text-xs text-ink-soft">{cancelled ? "Cancelled" : "Provisional"}</span>
                  )}
                </span>
                {[left, right].map((player) => {
                  const doubled = !cancelled && weekend.doubledBy.includes(player.id);
                  return (
                    <span
                      key={player.id}
                      className={cx(
                        "rounded-plate grid h-12 content-center justify-items-center",
                        !scored
                          ? "bg-board text-ink-soft"
                          : player.slot === 1
                            ? "bg-cobalt text-white"
                            : "bg-marigold text-ink",
                      )}
                    >
                      <span className="sr-only">{player.name}: </span>
                      {scored ? (
                        <span className="display text-2xl">{score?.players[player.id]?.total ?? 0}</span>
                      ) : (
                        !doubled && <span className="sr-only">no score yet</span>
                      )}
                      {doubled && <span className="text-xs leading-tight font-semibold">Double</span>}
                    </span>
                  );
                })}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
