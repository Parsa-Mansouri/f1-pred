import type { ReactNode } from "react";

/**
 * What you have chosen is the lead: stuck to the top of a phone, a column of its own on a wide screen,
 * with the things to choose from beside it.
 */
export function PickLayout({ lead, lock, children }: { lead: ReactNode; lock: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(23rem,30%)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:content-start lg:items-start lg:gap-x-10 lg:px-8 min-[100rem]:gap-x-16">
      <div className="sticky top-0 z-20 bg-lift px-2.5 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 lg:static lg:col-start-1 lg:row-start-1 lg:rounded-2xl lg:p-4">
        {lead}
      </div>
      <div className="min-w-0 px-2.5 py-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:p-0 lg:pb-10">{children}</div>
      <div className="contents lg:col-start-1 lg:row-start-2 lg:block">{lock}</div>
    </div>
  );
}
