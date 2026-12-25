import type { ReactNode } from "react";
import { cx } from "./cx";
import { CheckIcon, LockIcon } from "./icons";

export type BadgeKind = "provisional" | "changed" | "overridden" | "locked" | "missed" | "cancelled";

export interface BadgeProps {
  kind: BadgeKind;
  /** Replaces the standard wording. */
  children?: ReactNode;
}

// Told apart by their words; the fill only says how much it matters.
const KIND: Record<BadgeKind, { text: string; look: string }> = {
  provisional: { text: "Provisional", look: "bg-lift-2 text-chalk" },
  changed: { text: "Changed after penalty", look: "bg-chalk text-night" },
  overridden: { text: "Overridden", look: "bg-lift-2 text-chalk" },
  locked: { text: "Locked", look: "bg-chalk text-night" },
  missed: { text: "Missed", look: "bg-lift-2 text-chalk-soft" },
  cancelled: { text: "Cancelled", look: "bg-lift-2 text-chalk-soft" },
};

export function Badge({ kind, children }: BadgeProps) {
  return (
    <span className={cx("inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-full px-3 text-sm font-medium", KIND[kind].look)}>
      {kind === "locked" && <LockIcon className="size-3.5 shrink-0" />}
      {kind === "overridden" && <CheckIcon className="size-3.5 shrink-0" />}
      <span className="truncate">{children ?? KIND[kind].text}</span>
    </span>
  );
}
