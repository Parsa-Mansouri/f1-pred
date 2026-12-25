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
  info: "bg-lift text-chalk",
  error: "bg-lift text-flop shadow-[inset_0_0_0_1.5px_var(--color-flop)]",
  offline: "bg-chalk text-night",
};

export function Notice({ kind = "info", title, children, action }: NoticeProps) {
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cx("rounded-plate flex flex-wrap items-center gap-3 p-4 wrap-break-word", LOOK[kind])}>
      <div className="min-w-48 flex-1">
        <p className="font-medium leading-snug">{title}</p>
        {children && <div className={cx("text-sm", kind === "offline" ? "text-night" : "text-chalk-soft")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
