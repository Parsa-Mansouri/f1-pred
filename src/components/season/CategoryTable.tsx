import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Player } from "@/lib/types";
import { hitRate, strongest, type CategoryStat, type Tally } from "./stats";

const lower = (text: string) => text.replace(/^[A-Z](?!-)/, (c) => c.toLowerCase());
const fill = (player: Player) => (player.slot === 1 ? "bg-parsa" : "bg-amir");

/** Points per category, one player's bar each way from the middle, all on one scale. */
export function CategoryTable({ rows, overall, left, right }: {
  rows: CategoryStat[];
  overall: Record<string, Tally>;
  left: Player;
  right: Player;
}) {
  const both = [left, right];
  const most = Math.max(1, ...rows.flatMap((r) => both.map((p) => r.players[p.id].points)));
  const best = both.flatMap((player) => {
    const category = strongest(rows, player.id, player === left ? right.id : left.id);
    return category ? [`${player.name} gains most on ${lower(CATEGORY_LABEL[category])}.`] : [];
  });

  return (
    <section className="bg-lift px-5 py-10 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-x-[5vw] lg:px-8 lg:py-16">
      <div>
        <h2 className="big text-2xl lg:text-4xl">Where points come from</h2>
        {best.length > 0 && <p className="mt-2 max-w-[60ch] text-chalk-soft lg:mt-3 lg:text-lg">{best.join(" ")}</p>}
        <dl className="mt-8 grid grid-cols-2 gap-5 lg:mt-12 lg:grid-cols-1 lg:gap-10">
          {[
            { label: "Picks that scored", value: (t: Tally) => `${hitRate(t) ?? 0}%` },
            { label: "Picks exactly right", value: (t: Tally) => String(t.exact) },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-chalk-soft">{label}</dt>
              <dd className="mt-2 flex gap-5 lg:gap-12">
                {both.map((player) => (
                  <span key={player.id} className="min-w-0">
                    <span className="big tabular block text-3xl lg:text-6xl">{value(overall[player.id])}</span>
                    <span className="mt-1 flex items-center gap-1.5 text-sm text-chalk-soft">
                      <span aria-hidden className={cx("size-2 shrink-0 rounded-full", fill(player))} /><span className="truncate">{player.name}</span>
                    </span>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-10 lg:mt-0 lg:self-center">
        <p aria-hidden className="flex justify-between pb-4">
          {both.map((player) => (
            <span key={player.id} className="flex min-w-0 items-center gap-2 font-medium">
              <span className={cx("size-2.5 shrink-0 rounded-full", fill(player))} /><span className="truncate">{player.name}</span>
            </span>
          ))}
        </p>
        <ul className="flex flex-col gap-5 lg:gap-9">
          {rows.map(({ category, players }) => (
            <li key={category} className="grid grid-cols-2 gap-x-1 gap-y-1.5 lg:grid-cols-[minmax(0,1fr)_13rem_minmax(0,1fr)] lg:items-center lg:gap-x-4">
              <h3 className="col-span-2 text-center lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:text-lg lg:leading-snug">{CATEGORY_LABEL[category]}</h3>
              {both.map((player, side) => {
                const { points } = players[player.id];
                return (
                  <div key={player.id} style={{ "--size": `${Math.max(0, points) / most}` } as CSSProperties} className={cx("flex items-center gap-2.5 lg:row-start-1", side === 0 ? "flex-row-reverse lg:col-start-1" : "lg:col-start-3")}>
                    <span className="sr-only">{player.name}:</span>
                    <span aria-hidden className={cx("h-3 w-[calc(var(--size)*(100%-3rem))] lg:h-5", side === 0 ? "rounded-l-full" : "rounded-r-full", fill(player))} />
                    <span className="big tabular w-9 shrink-0 text-xl lg:text-3xl" style={{ textAlign: side === 0 ? "right" : "left" }}>{points}</span>
                  </div>
                );
              })}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
