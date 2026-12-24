import type { ReactNode } from "react";
import { cx } from "./cx";
import { CheckIcon, LockIcon } from "./icons";

export type BadgeKind = "provisional" | "changed" | "overridden" | "locked" | "missed" | "cancelled";

export interface BadgeProps {
  kind: BadgeKind;
  /** Replaces the standard wording. */
  children?: ReactNode;
}

// Told apart by words and line style, so they read on either player's half.
const KIND: Record<BadgeKind, { text: string; look: string }> = {
  provisional: { text: "Provisional", look: "border-dashed border-ink bg-white text-ink" },
  changed: { text: "Changed after penalty", look: "border-ink border-2 bg-white text-ink" },
  overridden: { text: "Overridden", look: "border-ink bg-slot text-ink" },
  locked: { text: "Locked", look: "border-ink bg-ink text-white" },
  missed: { text: "Missed", look: "border-edge bg-slot text-ink-soft" },
  cancelled: { text: "Cancelled", look: "border-edge bg-slot text-ink-soft line-through" },
};

export function Badge({ kind, children }: BadgeProps) {
  return (
    <span
      className={cx(
        "rounded-plate inline-flex max-w-full items-center gap-1 border px-2 py-0.5 text-xs font-semibold",
        KIND[kind].look,
      )}
    >
      {kind === "locked" && <LockIcon className="size-3 shrink-0" />}
      {kind === "overridden" && <CheckIcon className="size-3 shrink-0" />}
      <span className="truncate">{children ?? KIND[kind].text}</span>
    </span>
  );
}
