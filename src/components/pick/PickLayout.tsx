"use client";

import type { Route } from "next";
import { useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { TopBar } from "@/components/ui/PageHeader";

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

const WIDE = "(width >= 64rem)";
const onWide = (notify: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

export interface PickHead {
  title: string;
  weekendName: string;
  backHref: Route;
  countdown: ReactNode;
}

/**
 * The starting grid's page: the choice on the asphalt, the cars to choose from on paper under it, one screen
 * on a wide monitor. `lock` is a LockBar with `onGrid`, in thumb reach on a phone and at the stage's right otherwise.
 */
export function StageLayout({ title, weekendName, backHref, countdown, sticky = false, label, stage, lock, children }: PickHead & {
  /** Keeps the choice in view while a phone scrolls the cars. */
  sticky?: boolean;
  /** Names the stage for screen readers. */
  label: string;
  stage: ReactNode;
  lock: ReactNode;
  children: ReactNode;
}) {
  const wide = useSyncExternalStore(onWide, () => window.matchMedia(WIDE).matches, () => false);
  return (
    <div data-fits className="flex flex-1 flex-col bg-night text-chalk lg:h-svh lg:min-h-[40rem] lg:flex-none lg:overflow-hidden">
      <header className="pt-[env(safe-area-inset-top)]"><TopBar backHref={backHref} backLabel={`Back to the ${weekendName}`} /></header>

      <section aria-label={label} className={cx("asphalt lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[21vw_minmax(0,1fr)_16vw] lg:gap-x-[2vw] lg:px-8", sticky && "max-lg:sticky max-lg:top-0 max-lg:z-20")}>
        <div className="flex items-baseline justify-between gap-3 px-3 pt-2 lg:block lg:px-0 lg:pt-[4svh]">
          <h1 className="title text-lg lg:text-[clamp(2.25rem,3.3vw,5.25rem)]">{title}</h1>
          <p className="mt-3 text-lg max-lg:hidden min-[100rem]:text-2xl">{weekendName}</p>
          <div className="lg:hidden">{countdown}</div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-col px-3 pt-2 pb-2 lg:px-0 lg:pt-[4svh] lg:pb-[2.5svh] lg:[container-type:size]">{stage}</div>
        <div className="flex min-w-0 flex-col justify-between max-lg:hidden lg:py-[4svh]">
          <div className="text-right">{countdown}</div>
          {wide && lock}
        </div>
      </section>

      <div className="px-2.5 pt-3 pb-4 lg:shrink-0 lg:px-6 lg:pt-[1.8svh] lg:pb-[2.2svh]">{children}</div>
      {!wide && lock}
    </div>
  );
}
