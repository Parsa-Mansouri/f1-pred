import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Constructor, Driver, Slot } from "@/lib/types";

export type Outcome = "hit" | "near" | "miss";

export interface Cell {
  driver?: Driver;
  team?: Constructor;
  outcome?: Outcome;
  points?: number;
}

export interface SideInfo {
  name: string;
  slot: Slot;
  /** Not shown yet, whether or not it is locked. */
  sealed: boolean;
  /** Has locked. A sealed side that hasn't is still choosing. */
  locked: boolean;
  missed: boolean;
  /** Category points, once any of it has been scored. */
  total: number | null;
}

export interface NextAction {
  href: string;
  label: string;
}

export const FILL: Record<Slot, string> = { 1: "bg-cobalt text-white", 2: "bg-marigold text-ink" };

export function SideName({ side, showTotal }: { side: SideInfo; showTotal: boolean }) {
  return (
    <div className={cx("rounded-plate min-w-0 px-3 py-2", FILL[side.slot])}>
      <p className="truncate font-bold leading-snug">{side.name}</p>
      <p className="min-h-5 text-sm leading-snug font-semibold">
        {side.sealed
          ? side.locked
            ? "Locked"
            : "Not locked yet"
          : side.missed
            ? "No pick, 0 points"
            : showTotal && side.total !== null
              ? `${side.total} ${side.total === 1 ? "point" : "points"}`
              : ""}
      </p>
    </div>
  );
}

export function ActionLink({ action, player }: { action: NextAction; player: Slot }) {
  return (
    <Link
      href={action.href}
      className={cx(
        "rounded-plate inline-flex min-h-14 items-center justify-center px-5 text-center text-lg font-bold transition-transform duration-100 active:scale-[0.97]",
        FILL[player],
      )}
    >
      {action.label}
    </Link>
  );
}

export function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="rounded-plate inline-flex min-h-11 items-center px-3 font-semibold underline underline-offset-4">
      {children}
    </Link>
  );
}
