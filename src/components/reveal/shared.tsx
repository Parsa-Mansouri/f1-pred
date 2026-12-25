import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Constructor, Driver, Slot } from "@/lib/types";

export type Outcome = "hit" | "near" | "miss";

export interface Cell {
  driver?: Driver;
  team?: Constructor;
  outcome?: Outcome;
  points?: number;
  /** The car from above. Public: it is only the driver's entry for the weekend. */
  photo?: string | null;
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
