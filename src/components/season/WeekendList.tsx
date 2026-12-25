import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Player, SeasonBundle, SeasonScore, WeekendBundle } from "@/lib/types";
import { calledOff, doubleState, isFinished, type GapPoint } from "./stats";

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

const COLUMNS = "grid grid-cols-[1.75rem_minmax(0,1fr)_3.25rem_3.25rem_3.25rem] items-center gap-x-2 lg:grid-cols-[2.25rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem]";

/** Every weekend of the year with its points, and the running gap in the leader's colour. */
export function WeekendList({ season, scores, points, left, right }: {
  season: SeasonBundle;
  scores: SeasonScore;
  points: GapPoint[];
  left: Player;
  right: Player;
}) {
  return (
    <>
      <div aria-hidden className={cx(COLUMNS, "pb-2 text-right text-sm text-tarmac-soft")}>
        <span className="col-span-2" />
        <span className="truncate">{left.name}</span>
        <span className="truncate">{right.name}</span>
        <span>Gap</span>
      </div>
      <ul>
        {season.weekends.toSorted((a, b) => a.round - b.round).map((weekend) => {
          const score = scores.weekends.find((s) => s.weekendId === weekend.id);
          const cancelled = calledOff(weekend);
          const scored = !cancelled && hasScore(weekend, scores);
          const won = [left, right].map((p) => score?.players[p.id]?.total ?? 0);
          const gap = points.find((p) => p.round === weekend.round)?.gap;
          const doubled = cancelled ? [] : [left, right].filter((p) => weekend.doubledBy.includes(p.id));
          const note = cancelled
            ? "Cancelled"
            : [scored && score?.provisional && "Provisional", ...doubled.map((p) => `${p.name}'s double`)].filter(Boolean).join(", ");
          return (
            <li key={weekend.id} className="border-t border-white/10">
              <Link href={`/weekend/${weekend.round}`} className={cx(COLUMNS, "tabular -mx-2 min-h-11 rounded-md px-2 py-1 text-right transition-colors duration-150 hover:bg-white/6 active:bg-white/10")}>
                <span className="text-left text-tarmac-soft"><span className="sr-only">Round </span>{weekend.round}</span>
                <span className={cx("min-w-0 text-left leading-tight wrap-break-word", !scored && "text-tarmac-soft")}>
                  {weekend.name.replace(/ Grand Prix$/, "")}
                  {note && <span className="block text-sm text-tarmac-soft lg:ml-3 lg:inline">{note}</span>}
                </span>
                {[left, right].map((player, i) => (
                  <span key={player.id} className={scored && won[i] >= won[1 - i] ? "font-semibold" : "text-tarmac-soft"}>
                    <span className="sr-only">{player.name}: {!scored && "no score yet"}</span>
                    {scored && won[i]}
                  </span>
                ))}
                <span className={gap ? (gap > 0 ? "text-parsa" : "text-amir") : "text-tarmac-soft"}>
                  {gap !== undefined && (
                    <>
                      <span className="sr-only">{gap === 0 ? "Level" : `${gap > 0 ? left.name : right.name} ahead by`} </span>
                      {Math.abs(gap)}
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {[left, right].map((player, i) => (
        <p key={player.id} className={cx("text-sm text-tarmac-soft wrap-break-word", i === 0 && "border-t border-white/10 pt-4")}>{doubleText(season, player)}</p>
      ))}
    </>
  );
}
