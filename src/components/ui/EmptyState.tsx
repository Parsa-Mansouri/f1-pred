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
      <h2 className="display max-w-full text-3xl">{title}</h2>
      {children && <p className="max-w-[32ch] text-ink-soft">{children}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
