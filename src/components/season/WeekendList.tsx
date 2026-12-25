import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Player, SeasonBundle, SeasonScore, WeekendBundle } from "@/lib/types";
import { Band } from "./Band";
import { calledOff, doubleState, isFinished } from "./stats";

/** A weekend has a score to show once anything in it has been decided. */
const hasScore = (weekend: WeekendBundle, scores: SeasonScore) =>
  !calledOff(weekend) && (isFinished(weekend) ||
  Object.values(scores.weekends.find((s) => s.weekendId === weekend.id)?.players ?? {}).some((p) =>
    p.lines.some((l) => l.outcome === "exact" || l.outcome === "near" || l.outcome === "miss"),
  ));

const short = (weekend: WeekendBundle) => weekend.name.replace(/ Grand Prix$/, "");

/** Scored weekends as tiles in the winner's colour; the rest of the calendar stays small below them. */
export function WeekendList({ season, scores, left, right }: { season: SeasonBundle; scores: SeasonScore; left: Player; right: Player }) {
  const weekends = season.weekends.toSorted((a, b) => a.round - b.round);
  const tiles = weekends.filter((w) => hasScore(w, scores)).map((weekend) => {
    const score = scores.weekends.find((s) => s.weekendId === weekend.id);
    const won = [left, right].map((p) => score?.players[p.id]?.total ?? 0);
    const notes = [
      !isFinished(weekend) ? "Under way" : score?.provisional && "Provisional",
      ...[left, right].filter((p) => weekend.doubledBy.includes(p.id)).map((p) => `${p.name}'s double`),
    ].filter(Boolean);
    return { weekend, won, lead: won[0] - won[1], notes };
  });
  const rest = weekends.filter((w) => !hasScore(w, scores));

  const done = tiles.filter((t) => isFinished(t.weekend));
  const count = { left: done.filter((t) => t.lead > 0).length, right: done.filter((t) => t.lead < 0).length };
  const level = done.length - count.left - count.right;
  const doubles = [left, right].flatMap((player) => {
    const state = doubleState(season, player.id);
    if (state.kind === "played") return [];
    return [state.kind === "set" ? `${player.name}'s double is set for the ${state.weekend.name}.` : `${player.name} still has a double to play.`];
  });

  return (
    <Band
      raised
      title="Weekends"
      answer={done.length > 0 && `${left.name} has won ${count.left}, ${right.name} ${count.right}${level ? `, and ${level} ${level === 1 ? "was" : "were"} level` : ""}. ${doubles.join(" ")}`}
    >
      {tiles.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:gap-3 min-[100rem]:grid-cols-8">
          {tiles.map(({ weekend, won, lead, notes }) => (
            <li key={weekend.id}>
              <Link
                href={`/weekend/${weekend.round}`}
                className={cx(
                  "flex h-full min-h-32 flex-col rounded-xl p-4 transition-[transform,filter] duration-150 hover:brightness-115 active:scale-[0.98] lg:min-h-40",
                  lead > 0 ? "bg-[#1f5a47]" : lead < 0 ? "bg-[#8a4120]" : "bg-[#46525e]",
                )}
              >
                <span className="font-medium"><span className="sr-only">Round {weekend.round}, </span>{short(weekend)}</span>
                {notes.length > 0 && <span className="text-sm leading-snug text-white/85">{notes.join(", ")}</span>}
                <span className="mt-auto pt-3">
                  <span className="big tabular block text-3xl lg:text-4xl" aria-hidden>
                    {won[0]}<span className="font-normal text-white/60">–</span>{won[1]}
                  </span>
                  <span aria-hidden className="mt-1 block text-sm text-white/85">{lead === 0 ? "Level" : `${lead > 0 ? left.name : right.name} by ${Math.abs(lead)}`}</span>
                  <span className="sr-only">{left.name} {won[0]}, {right.name} {won[1]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <>
          <h3 className={cx("font-medium", tiles.length > 0 && "mt-9 lg:mt-12")}>Still to come</h3>
          <ul className="mt-2 grid grid-cols-2 gap-x-2 sm:grid-cols-4 lg:gap-x-3 min-[100rem]:grid-cols-8">
            {rest.map((weekend) => (
              <li key={weekend.id}>
                <Link href={`/weekend/${weekend.round}`} className="tabular flex min-h-11 items-center gap-2.5 text-tarmac-soft transition-colors duration-150 hover:text-white">
                  <span className="w-5 text-sm">{weekend.round}</span>
                  <span className="truncate">{short(weekend)}</span>
                  {calledOff(weekend) && <span className="text-sm">cancelled</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Band>
  );
}
