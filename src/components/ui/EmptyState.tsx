import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  /** Says what will appear here or what to do next. */
  children?: ReactNode;
  action?: ReactNode;
}

/** A page with nothing on it yet. What's missing is the lead, on the same left edge as every other page. */
export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="px-5 pt-2 pb-10 wrap-break-word lg:px-8 lg:pt-10">
      <h2 className="big text-3xl lg:text-6xl">{title}</h2>
      {children && <p className="mt-3 max-w-[40ch] text-chalk-soft lg:text-lg">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
