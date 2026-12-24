import type { ReactNode } from "react";
import { cx } from "./cx";

export interface NoticeProps {
  kind?: "info" | "error" | "offline";
  title: string;
  children?: ReactNode;
  /** A button that fixes or retries. */
  action?: ReactNode;
}

const LOOK = {
  info: "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-edge)]",
  error: "bg-white text-flop shadow-[inset_0_0_0_2px_var(--color-flop)]",
  offline: "bg-ink text-white",
};

export function Notice({ kind = "info", title, children, action }: NoticeProps) {
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cx("rounded-plate flex flex-wrap items-center gap-3 p-3 wrap-break-word", LOOK[kind])}>
      <div className="min-w-48 flex-1">
        <p className="font-bold leading-snug">{title}</p>
        {children && <div className={cx("text-sm", kind === "offline" ? "text-white" : "text-ink")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
