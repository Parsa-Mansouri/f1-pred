import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import type { Player, PlayerWeekendScore } from "@/lib/types";

/** What one category is showing for one player. */
function cell(score: PlayerWeekendScore | undefined, category: string): { main: string | number; note: string } {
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

/** Points per category, facing each other: the category in the middle and each player's bar growing outwards. */
export function PointsTable({ players, scores, hasSprint }: {
  players: Player[];
  scores: Record<string, PlayerWeekendScore>;
  hasSprint: boolean;
}) {
  const rows: { label: string; cells: { main: string | number; note: string }[] }[] = weekendCategories(hasSprint).map((category) => ({
    label: CATEGORY_LABEL[category],
    cells: players.map((p) => cell(scores[p.id], category)),
  }));
  if (players.some((p) => scores[p.id]?.doubled)) {
    rows.push({
      label: "Double weekend",
      cells: players.map((p) => ({ main: scores[p.id]?.doubled ? scores[p.id].total - scores[p.id].base : "Not used", note: "" })),
    });
  }
  const most = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => (typeof c.main === "number" ? c.main : 0))));

  const side = (row: (typeof rows)[number], i: number) => {
    const { main, note } = row.cells[i];
    const left = players[i].slot === 1;
    return (
      <td className="p-0">
        <div className={cx("flex min-h-11 items-center gap-2 lg:min-h-14 lg:gap-3", left ? "flex-row-reverse" : "")}>
          <span className={cx("shrink-0", left ? "text-right" : "text-left")}>
            {typeof main === "number" ? (
              <span className="display block w-[1.2em] text-center text-3xl lg:text-4xl">{main}</span>
            ) : (
              <span className="px-2 text-sm text-chalk-soft">{main}</span>
            )}
            {note && <span className="block text-xs text-chalk-soft">{note}</span>}
          </span>
          {typeof main === "number" && (
            <span className="flex h-6 min-w-0 flex-1 lg:h-8" style={{ justifyContent: left ? "flex-end" : "flex-start" }} aria-hidden>
              <span className={cx("h-full", left ? "bg-parsa" : "bg-amir")} style={{ width: `${(main / most) * 100}%` }} />
            </span>
          )}
        </div>
      </td>
    );
  };

  return (
    <table className="tabular w-full table-fixed">
      <caption className="sr-only">Points this weekend</caption>
      <colgroup>
        <col />
        <col className="w-32 lg:w-48" />
        <col />
      </colgroup>
      <thead className="sr-only">
        <tr>
          <th scope="col">{players[0].name}</th>
          <th scope="col">Category</th>
          <th scope="col">{players[1].name}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            {side(row, 0)}
            <th scope="row" className="px-1 text-center text-sm leading-tight font-semibold lg:text-base">{row.label}</th>
            {side(row, 1)}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-4 border-chalk">
          <td className="display pt-2 pr-1 text-right text-5xl lg:text-7xl">{scores[players[0].id]?.total ?? 0}</td>
          <th scope="row" className="pt-2 text-center text-base font-bold lg:text-xl">Total</th>
          <td className="display pt-2 pl-1 text-5xl lg:text-7xl">{scores[players[1].id]?.total ?? 0}</td>
        </tr>
      </tfoot>
    </table>
  );
}
