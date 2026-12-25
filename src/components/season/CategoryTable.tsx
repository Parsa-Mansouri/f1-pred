import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Player } from "@/lib/types";
import { hitRate, type CategoryStat, type Tally } from "./stats";

/** Points per category, one thin bar each on the same scale. */
export function CategoryTable({ rows, overall, left, right }: {
  rows: CategoryStat[];
  overall: Record<string, Tally>;
  left: Player;
  right: Player;
}) {
  const both = [left, right];
  const most = Math.max(1, ...rows.flatMap((r) => both.map((p) => r.players[p.id].points)));
  return (
    <>
      <ul className="flex flex-col gap-4">
        {rows.map(({ category, players }) => (
          <li key={category}>
            <h3>{CATEGORY_LABEL[category]}</h3>
            {both.map((player) => {
              const { points } = players[player.id];
              return (
                <p key={player.id} className="flex h-5 items-center gap-3">
                  <span className="sr-only">{player.name}:</span>
                  <span aria-hidden className="h-1 flex-1">
                    <span className={cx("block h-full rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} style={{ width: `${(Math.max(0, points) / most) * 100}%` }} />
                  </span>
                  <span className="tabular w-8 text-right text-sm">{points}</span>
                </p>
              );
            })}
          </li>
        ))}
      </ul>
      <table className="tabular mt-6 w-full text-left">
        <caption className="sr-only">How often each player is right</caption>
        <thead>
          <tr className="text-sm text-tarmac-soft">
            <td />
            {both.map((p) => <th key={p.id} scope="col" className="w-20 max-w-20 truncate pb-1 text-right font-normal">{p.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {[
            { label: "Picks that scored", value: (t: Tally) => (hitRate(t) === null ? "None yet" : `${hitRate(t)}%`) },
            { label: "Exactly right", value: (t: Tally) => String(t.exact) },
          ].map(({ label, value }) => (
            <tr key={label} className="h-9 border-t border-white/10">
              <th scope="row" className="font-normal">{label}</th>
              {both.map((p) => <td key={p.id} className="text-right">{value(overall[p.id])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
