import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Player, Slot } from "@/lib/types";

/** The panels laid over the 3D scene. */

export const FILL: Record<Slot, string> = { 1: "bg-parsa", 2: "bg-amir" };

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl bg-night/88 p-4 lg:p-5", className)}>{children}</div>;
}

/** The one main button of a view. */
export function Go({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center justify-center rounded-full bg-chalk px-4 py-1.5 text-center leading-tight text-[0.95rem] font-medium text-night transition-[transform,background-color] duration-150 hover:bg-chalk-soft active:scale-[0.98]"
    >
      {children}
    </Link>
  );
}

/** Two players and their points, leader first. */
export function Standings({ rows }: { rows: { player: Player; points: number }[] }) {
  return (
    <ol className="flex flex-col gap-1.5">
      {[...rows].sort((a, b) => b.points - a.points).map(({ player, points }) => (
        <li key={player.id} className="flex items-center gap-2.5">
          <span aria-hidden className={cx("size-2 rounded-full", FILL[player.slot])} />
          <span className="min-w-0 flex-1 truncate">{player.name}</span>
          <span className="tabular font-semibold">{points}</span>
        </li>
      ))}
    </ol>
  );
}

export interface PickRow { key: string; label: string; locked: boolean[] }

/** Who has locked what, never the pick itself. */
export function PickList({ rows, players }: { rows: PickRow[]; players: Player[] }) {
  return (
    <>
      <table className="w-full max-lg:hidden">
        <thead>
          <tr className="text-sm text-chalk-soft">
            <th className="pb-1.5 text-left font-normal">Locked in</th>
            {players.map((p, i) => <th key={p.id} className="w-13 pb-1.5 text-center font-normal">{i === 0 ? "You" : p.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="h-7">
              <th scope="row" className="text-left font-normal">{row.label}</th>
              {row.locked.map((locked, i) => (
                <td key={players[i].id}>
                  <span className={cx("mx-auto grid size-4.5 place-items-center rounded-full", locked ? FILL[players[i].slot] : "shadow-[inset_0_0_0_1.5px_var(--color-rule)]")}>
                    {locked && <svg aria-hidden viewBox="0 0 16 16" className="size-3 fill-none stroke-night stroke-[2.6] [stroke-linecap:round] [stroke-linejoin:round]"><path d="m4 8.4 2.7 2.7L12 5.4" /></svg>}
                    <span className="sr-only">{locked ? "Locked" : "Still open"}</span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="flex justify-between gap-4 text-[0.95rem] lg:hidden">
        {players.map((p, i) => (
          <div key={p.id} className="flex items-center gap-2">
            <dt className="flex items-center gap-2"><span aria-hidden className={cx("size-2.5 rounded-full", FILL[p.slot])} />{i === 0 ? "You" : p.name}</dt>
            <dd className="tabular text-chalk-soft">{rows.filter((r) => r.locked[i]).length} of {rows.length} in</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
