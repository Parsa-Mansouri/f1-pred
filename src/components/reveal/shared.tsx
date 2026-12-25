import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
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

/** A player's colour, only ever as a dot or a thin bar. */
export const BAR: Record<Slot, string> = { 1: "bg-parsa", 2: "bg-amir" };

export function Who({ slot, name, className }: { slot: Slot; name: string; className?: string }) {
  return (
    <span className={cx("inline-flex max-w-full min-w-0 items-center gap-2", className)}>
      <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", BAR[slot])} />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** A player's name and, once scored, what this category gave them. */
export function SideName({ side, showTotal }: { side: SideInfo; showTotal: boolean }) {
  const right = side.slot === 2;
  return (
    <div className={cx("flex min-w-0 flex-col", right && "items-end text-right")}>
      <h2 className="max-w-full font-medium lg:text-lg">
        <Who slot={side.slot} name={side.name} />
      </h2>
      {!side.sealed && !side.missed && showTotal && side.total !== null ? (
        <p className="flex items-baseline gap-1.5">
          <span className="big tabular text-5xl lg:text-7xl">{side.total}</span>
          <span className="text-sm text-chalk-soft">{side.total === 1 ? "point" : "points"}</span>
        </p>
      ) : (
        <p className="flex min-h-12 items-center gap-1.5 text-sm text-chalk-soft lg:min-h-18 lg:text-base">
          {side.sealed && side.locked && <LockIcon />}
          {side.sealed ? (side.locked ? "Locked" : "Not locked yet") : side.missed ? "No pick, 0 points" : ""}
        </p>
      )}
    </div>
  );
}

export function ActionLink({ action }: { action: NextAction }) {
  return (
    <Link
      href={action.href}
      className="inline-flex min-h-12 items-center justify-center rounded-full bg-chalk px-5 text-center text-[1.05rem] font-medium text-night transition-[transform,background-color] duration-150 ease-out-strong hover:bg-chalk-soft active:scale-[0.97]"
    >
      {action.label}
    </Link>
  );
}

export function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center rounded-lg underline decoration-current/30 underline-offset-4 hover:decoration-current">
      {children}
    </Link>
  );
}
