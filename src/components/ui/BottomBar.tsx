import type { ReactNode } from "react";

export interface BottomBarProps {
  children: ReactNode;
  /** A short line above the actions. Pass an empty string to reserve its space. */
  note?: ReactNode;
}

/** Thumb-reach actions. Make the page a flex column and this stays at its foot. */
export function BottomBar({ children, note }: BottomBarProps) {
  return (
    <div className="sticky bottom-0 z-30 mt-auto border-t border-slot bg-board px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {note !== undefined && <p className="min-h-5 pb-1 text-center text-sm text-ink-soft">{note}</p>}
      <div className="flex gap-2 *:flex-1">{children}</div>
    </div>
  );
}
