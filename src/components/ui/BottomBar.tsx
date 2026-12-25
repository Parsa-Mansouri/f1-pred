import type { ReactNode } from "react";

export interface BottomBarProps {
  children: ReactNode;
  /** A short line above the actions. Pass an empty string to reserve its space. */
  note?: ReactNode;
}

/** Thumb-reach actions. Make the page a flex column and this stays at its foot. */
export function BottomBar({ children, note }: BottomBarProps) {
  return (
    <div className="gutter sticky bottom-0 z-30 mt-auto bg-night pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:flex lg:items-center lg:justify-end lg:gap-6">
      {note !== undefined && <p className="min-h-5 pb-1 text-center text-sm text-chalk-soft lg:pb-0 lg:text-base">{note}</p>}
      <div className="flex gap-2 *:flex-1 lg:*:min-w-56">{children}</div>
    </div>
  );
}
