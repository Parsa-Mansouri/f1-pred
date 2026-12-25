import Link from "next/link";
import { placeFor } from "@/components/scene/places";
import { cx } from "@/components/ui/cx";
import outlines from "@/data/outlines.json";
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

/** The circuit from above, as one thin line. */
function Track({ location, className }: { location: string; className: string }) {
  const outline = outlines[placeFor(location).track as keyof typeof outlines];
  return outline && (
    <svg aria-hidden viewBox={outline.box} className={cx("overflow-visible", className)}>
      <path d={outline.path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Each scored weekend is its circuit and its score; the rest of the calendar is small outlines still to be driven. */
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
      title="Weekends"
      answer={done.length > 0 && `${left.name} has won ${count.left}, ${right.name} ${count.right}${level ? `, and ${level} ${level === 1 ? "was" : "were"} level` : ""}. ${doubles.join(" ")}`}
    >
      {tiles.length > 0 && (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-4 lg:gap-x-6 lg:gap-y-12 min-[75rem]:grid-cols-8">
          {tiles.map(({ weekend, won, lead, notes }) => (
            <li key={weekend.id}>
              <Link
                href={`/weekend/${weekend.round}`}
                className="group flex h-full flex-col items-center rounded-2xl py-2 text-center transition-[transform,background-color] duration-150 hover:bg-chalk/5 active:scale-[0.97]"
              >
                <Track location={weekend.location} className="h-24 w-4/5 lg:h-28" />
                <span className="mt-4 line-clamp-2 w-full px-1 leading-snug font-medium wrap-break-word"><span className="sr-only">Round {weekend.round}, </span>{short(weekend)}</span>
                <span aria-hidden className="big tabular mt-1 block text-3xl lg:text-4xl">
                  {won[0]}<span className="px-1 text-chalk-soft">–</span>{won[1]}
                </span>
                {/* The bar sits on the winner's side. */}
                <span aria-hidden className="mt-2 flex w-20 gap-0.5">
                  <span className={cx("h-1 flex-1 rounded-full", lead > 0 ? "bg-parsa" : "bg-lift-2")} />
                  <span className={cx("h-1 flex-1 rounded-full", lead < 0 ? "bg-amir" : "bg-lift-2")} />
                </span>
                <span aria-hidden className="mt-1.5 block text-sm text-chalk-soft">{lead === 0 ? "Level" : `${lead > 0 ? left.name : right.name} by ${Math.abs(lead)}`}</span>
                {notes.length > 0 && <span className="text-sm leading-snug text-chalk-soft">{notes.join(", ")}</span>}
                <span className="sr-only">{left.name} {won[0]}, {right.name} {won[1]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <>
          <h3 className={cx("text-lg font-medium", tiles.length > 0 && "mt-10 lg:mt-16")}>Still to come</h3>
          <ul className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-6 lg:grid-cols-8 min-[75rem]:grid-cols-12">
            {rest.map((weekend) => (
              <li key={weekend.id} className="min-w-0">
                <Link href={`/weekend/${weekend.round}`} className="flex min-h-11 flex-col items-center gap-2 rounded-xl py-1.5 text-center text-chalk-soft transition-colors duration-150 hover:bg-chalk/5 hover:text-chalk">
                  <Track location={weekend.location} className={cx("h-10 w-3/5 lg:h-14", calledOff(weekend) ? "opacity-30" : "opacity-70")} />
                  <span className="line-clamp-2 w-full text-sm leading-snug wrap-break-word"><span className="sr-only">Round {weekend.round}, </span>{short(weekend)}</span>
                  {calledOff(weekend) && <span className="-mt-2 text-sm">cancelled</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Band>
  );
}
