import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import type { Player, PlayerWeekendScore } from "@/lib/types";

/** What one category is showing for one player. */
function cell(score: PlayerWeekendScore | undefined, category: string) {
  const lines = score?.lines.filter((l) => l.category === category) ?? [];
  if (lines.length === 0) return { main: "Hidden", note: "" };
  if (lines.every((l) => l.outcome === "void")) return { main: "Void", note: "" };
  if (lines.every((l) => l.outcome === "no_pick")) return { main: "No pick", note: "" };
  if (lines.every((l) => l.outcome === "pending" || l.outcome === "no_pick")) return { main: "Pending", note: "" };
  return {
    main: lines.reduce((sum, l) => sum + l.points, 0),
    note: lines.some((l) => l.outcome === "pending") ? "so far" : "",
  };
}

export function PointsTable({ players, scores, hasSprint }: {
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  hasSprint: boolean;
}) {
  const doubled = players.some((p) => scores[p.id]?.doubled);
  return (
    <table className="tabular w-full table-fixed text-sm">
      <caption className="sr-only">Points this weekend</caption>
      <thead>
        <tr>
          <td />
          {players.map((p) => (
            <th
              key={p.id}
              scope="col"
              className={cx("w-24 truncate px-1 py-2", p.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}
            >
              {p.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weekendCategories(hasSprint).map((category) => (
          <tr key={category} className="border-b border-slot">
            <th scope="row" className="py-2 text-left font-semibold">{CATEGORY_LABEL[category]}</th>
            {players.map((p) => {
              const { main, note } = cell(scores[p.id], category);
              return (
                <td key={p.id} className="px-1 text-center">
                  {typeof main === "number" ? <span className="display text-2xl">{main}</span> : <span className="text-ink-soft">{main}</span>}
                  {note && <span className="block text-xs text-ink-soft">{note}</span>}
                </td>
              );
            })}
          </tr>
        ))}
        {doubled && (
          <tr className="border-b border-slot">
            <th scope="row" className="py-2 text-left font-semibold">Double weekend</th>
            {players.map((p) => (
              <td key={p.id} className="px-1 text-center">
                {scores[p.id]?.doubled ? (
                  <span className="display text-2xl">+{scores[p.id].total - scores[p.id].base}</span>
                ) : (
                  <span className="text-ink-soft">Not used</span>
                )}
              </td>
            ))}
          </tr>
        )}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-ink">
          <th scope="row" className="py-2 text-left text-base font-bold">Total</th>
          {players.map((p) => (
            <td key={p.id} className="display px-1 text-center text-4xl">{scores[p.id]?.total ?? 0}</td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}
