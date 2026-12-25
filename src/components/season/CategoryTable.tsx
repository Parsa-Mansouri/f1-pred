import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Player } from "@/lib/types";
import { Band } from "./Band";
import { hitRate, strongest, type CategoryStat, type Tally } from "./stats";

const lower = (text: string) => text.replace(/^[A-Z](?!-)/, (c) => c.toLowerCase());
const fill = (player: Player) => (player.slot === 1 ? "bg-parsa" : "bg-amir");

/** Points per category as pairs of columns, all on one scale. On a phone the columns lie down. */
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
    <Band title="Where points come from" answer={best.join(" ")}>
      <div className="flex flex-col gap-12 lg:flex-row lg:gap-16 2xl:gap-28">
        <ul className="flex flex-1 flex-col gap-5 lg:flex-row lg:gap-4">
          {rows.map(({ category, players }) => (
            <li key={category} className="flex flex-1 flex-col gap-1.5 lg:flex-col-reverse lg:gap-4">
              <h3 className="lg:min-h-12 lg:text-center lg:leading-snug">{CATEGORY_LABEL[category]}</h3>
              <div className="flex flex-col gap-1.5 lg:h-72 lg:flex-row lg:items-end lg:justify-center lg:gap-2">
                {both.map((player) => {
                  const { points } = players[player.id];
                  return (
                    <div key={player.id} style={{ "--size": `${(Math.max(0, points) / most) * 88}%` } as CSSProperties} className="flex items-center gap-3 lg:h-full lg:w-12 lg:flex-col lg:justify-end lg:gap-2 2xl:w-16">
                      <span className="sr-only">{player.name}:</span>
                      <span aria-hidden className={cx("order-1 h-5 w-(--size) rounded-sm lg:order-2 lg:h-(--size) lg:w-full", fill(player))} />
                      <span className="tabular order-2 font-semibold lg:order-1 lg:text-lg">{points}</span>
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>

        <dl className="grid shrink-0 grid-cols-2 gap-8 lg:w-72 lg:grid-cols-1 lg:content-start 2xl:w-96">
          {[
            { label: "Picks that scored", value: (t: Tally) => (hitRate(t) === null ? "0%" : `${hitRate(t)}%`) },
            { label: "Picks exactly right", value: (t: Tally) => String(t.exact) },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-tarmac-soft">{label}</dt>
              <dd className="mt-2 flex flex-col gap-1.5 lg:grid lg:grid-cols-2 lg:gap-6">
                {both.map((player) => (
                  <span key={player.id}>
                    <span className="big tabular block text-3xl lg:text-5xl">{value(overall[player.id])}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-sm text-tarmac-soft">
                      <span aria-hidden className={cx("size-2 rounded-full", fill(player))} />{player.name}
                    </span>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Band>
  );
}
