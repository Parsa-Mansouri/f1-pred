import { cx } from "@/components/ui/cx";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import type { Player, PlayerWeekendScore } from "@/lib/types";
import { PlayerName, playerFill } from "./Claim";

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

/** Points per category, back to back: read a line across to see who took it. */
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
      <td className={cx("p-0", left ? "pr-px" : "pl-px")}>
        {/* Mirrored for the left player, so both bars start at the middle and each number sits at the end of its bar. */}
        <div className={cx("flex min-h-11 items-center gap-2 lg:min-h-13", left && "flex-row-reverse")}>
          {typeof main === "number" && main > 0 && (
            <span
              aria-hidden
              className={cx("h-3.5 shrink-0 lg:h-5", left ? "rounded-l-sm" : "rounded-r-sm", playerFill(players[i]))}
              // The longest bar stops short, leaving room for its number.
              style={{ width: `calc((100% - 3rem) * ${main / most})` }}
            />
          )}
          <span className={left ? "pl-1 text-right" : "pr-1 text-left"}>
            {typeof main === "number" ? (
              <span className="tabular text-lg font-medium lg:text-xl">{main}</span>
            ) : (
              <span className="px-1 text-sm text-chalk-soft">{main}</span>
            )}
            {note && <span className="block text-sm leading-none text-chalk-soft">{note}</span>}
          </span>
        </div>
      </td>
    );
  };

  return (
    <table className="tabular w-full max-w-5xl table-fixed min-[120rem]:max-w-none">
      <caption className="sr-only">Points this weekend</caption>
      <colgroup>
        <col className="w-[7.25rem] sm:w-48 lg:w-56" />
        <col />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">Category</span></th>
          <th scope="col" className="pr-2 pb-2 font-medium"><PlayerName player={players[0]} className="justify-end" /></th>
          <th scope="col" className="pb-2 pl-2 font-medium"><PlayerName player={players[1]} /></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" className="pr-2 text-left text-sm leading-tight font-normal text-chalk-soft sm:text-base">{row.label}</th>
            {side(row, 0)}
            {side(row, 1)}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="pt-4 text-left text-lg font-medium lg:text-xl">Total</th>
          <td className="big tabular pt-4 pr-3 text-right text-4xl lg:text-6xl">{scores[players[0].id]?.total ?? 0}</td>
          <td className="big tabular pt-4 pl-3 text-4xl lg:text-6xl">{scores[players[1].id]?.total ?? 0}</td>
        </tr>
      </tfoot>
    </table>
  );
}
