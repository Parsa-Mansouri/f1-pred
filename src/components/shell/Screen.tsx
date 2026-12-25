import type { ReactNode } from "react";

/** Full width at every size. Content keeps clear of the edges with the `gutter` utility. A flex column, so BottomBar can rest at its foot. */
export function Screen({ children }: { children: ReactNode }) {
  return <main className="flex min-h-svh w-full flex-col">{children}</main>;
}
