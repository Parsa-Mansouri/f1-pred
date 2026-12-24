import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Player } from "@/lib/types";
import { hitRate, strongest, type CategoryStat, type Tally } from "./stats";

const lower = (text: string) => text.replace(/^[A-Z](?!-)/, (c) => c.toLowerCase());

/** Points per category, side by side. The better score sits on its player's colour. */
export function CategoryTable({ rows, overall, left, right }: {
  rows: CategoryStat[];
  overall: Record<string, Tally>;
  left: Player;
  right: Player;
}) {
  const best = [left, right].flatMap((player) => {
    const category = strongest(rows, player.id, player === left ? right.id : left.id);
    return category ? [{ player, category }] : [];
  });

  return (
    <>
      {best.map(({ player, category }) => (
        <p key={player.id} className="pb-1 wrap-break-word">
          {player.name} gains most on {lower(CATEGORY_LABEL[category])}.
        </p>
      ))}
      <table className="mt-1 w-full table-fixed border-separate border-spacing-y-1 text-left tabular">
        <caption className="sr-only">Points and hits in each category</caption>
        <thead>
          <tr className="text-sm">
            <th scope="col" className="font-semibold">Category</th>
            {[left, right].map((player) => (
              <th key={player.id} scope="col" className="w-24 truncate px-1 text-center font-bold">
                {player.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ category, players }) => (
            <tr key={category}>
              <th scope="row" className="pr-2 font-semibold">{CATEGORY_LABEL[category]}</th>
              {[left, right].map((player) => {
                const tally = players[player.id];
                const ahead = tally.points > players[player === left ? right.id : left.id].points;
                return (
                  <td key={player.id} className="px-0.5 text-center">
                    <span
                      className={cx(
                        "rounded-plate block py-1",
                        !ahead ? "bg-white" : player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink",
                      )}
                    >
                      <span className="display block text-2xl">{tally.points}</span>
                      <span className="block text-xs">
                        {tally.decided ? `${tally.hits} of ${tally.decided} hit` : "No picks yet"}
                      </span>
                      {ahead && <span className="sr-only">leads</span>}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
          {[
            { label: "Exact hits", value: (t: Tally) => String(t.exact) },
            { label: "Hit rate", value: (t: Tally) => (hitRate(t) === null ? "None yet" : `${hitRate(t)}%`) },
          ].map(({ label, value }) => (
            <tr key={label}>
              <th scope="row" className="pr-2 font-semibold">{label}</th>
              {[left, right].map((player) => (
                <td key={player.id} className="display px-0.5 text-center text-2xl">{value(overall[player.id])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
