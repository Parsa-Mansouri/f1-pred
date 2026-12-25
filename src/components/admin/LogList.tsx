"use client";

import { useSyncExternalStore } from "react";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/EmptyState";
import { LocalTime } from "./LocalTime";
import { LogDetail } from "./LogDetail";
import type { LogEntry } from "./logText";

const never = () => () => {};
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The change log as days, newest first, each on its own band. */
export function LogList({ entries }: { entries: LogEntry[] }) {
  // Days are cut in this phone's zone. Until it is known the server cuts them in UTC.
  const timeZone = useSyncExternalStore(never, zone, () => "UTC");
  const ready = useSyncExternalStore(never, () => true, () => false);

  if (!entries.length) {
    return <EmptyState title="Nothing changed yet">Corrections and other changes show up here.</EmptyState>;
  }

  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone });
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
  const days = new Map<string, LogEntry[]>();
  for (const entry of entries) {
    const key = day.format(Date.parse(entry.at));
    days.set(key, [...(days.get(key) ?? []), entry]);
  }

  return (
    <div>
      {[...days].map(([label, list], i) => (
        <section key={label} aria-label={label} className={cx("grid gap-5 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:px-8 lg:py-16", i % 2 === 0 && "bg-lift")}>
          <div className="lg:sticky lg:top-8 lg:self-start">
            <h2 className="big text-2xl lg:text-4xl">{label.replace(/,? \d{4}$/, "")}</h2>
            <p className="mt-1 text-chalk-soft">{list.length === 1 ? "1 change" : `${list.length} changes`}</p>
          </div>
          <ul className="flex flex-col gap-7">
            {list.map((entry) => (
              <li key={entry.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 wrap-break-word">
                <time dateTime={entry.at} className="tabular pt-0.5 text-sm text-chalk-soft">
                  {ready ? clock.format(Date.parse(entry.at)) : ""}
                </time>
                <div className="max-w-[60ch]">
                  <p className={cx(entry.id === entries[0].id && "text-xl lg:text-2xl")}>
                    <span aria-hidden className={cx("mr-2 inline-block size-2 rounded-full align-middle", entry.slot === 1 ? "bg-parsa" : entry.slot === 2 ? "bg-amir" : "bg-rule")} />
                    {entry.text}
                    {entry.startsAt && (
                      <>
                        {" "}<LocalTime iso={entry.startsAt} />.
                      </>
                    )}
                  </p>
                  {entry.lines && <LogDetail lines={entry.lines} />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
