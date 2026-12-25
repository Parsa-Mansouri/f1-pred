import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  /** Says what will appear here or what to do next. */
  children?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center wrap-break-word">
      <h2 className="big max-w-full text-2xl">{title}</h2>
      {children && <p className="max-w-[32ch] text-chalk-soft">{children}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
