import type { ReactNode } from "react";

/** One phone-width column. A flex column, so BottomBar can rest at its foot. */
export function Screen({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-svh w-full max-w-xl flex-col">{children}</main>;
}
