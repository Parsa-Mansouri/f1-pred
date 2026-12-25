import type { Metadata } from "next";
import Link from "next/link";
import { Health } from "@/components/admin/Health";
import { LocalTime } from "@/components/admin/LocalTime";
import { logEntries } from "@/components/admin/logText";
import { ACTION, QUIET } from "@/components/admin/styles";
import { TrackOutline } from "@/components/admin/TrackOutline";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAdmin, getAudit, getRuns } from "./data";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const season = await getAdmin();
  const [runs, audit] = await Promise.all([getRuns(), getAudit()]);
  const started = season.weekends.filter((w) =>
    w.sessions.some((s) => Date.parse(s.startsAt) <= Date.parse(season.serverNow)),
  );
  const last = started.at(-1);
  const next = season.weekends.find((w) => !w.cancelled && w.round > (last?.round ?? 0));
  const recent = logEntries(audit.slice(0, 3), season);

  const champion = season.drivers.find((d) => d.id === season.title.championDriverId);
  const team = season.constructors.find((c) => c.id === season.title.championConstructorId);

  return (
    <Screen>
      <LiveRefresh waiting={runs.some((r) => r.status === "running")} />
      {/* One screen on a desktop: how things are on the road, then the weekends beside the rest. */}
      <div data-fits className="flex flex-1 flex-col lg:[@media(height>=44rem)]:h-svh lg:[@media(height>=44rem)]:flex-none">
        <PageHeader title="Admin" backHref="/" backLabel="Back to the season">
          <Health runs={runs} weekends={season.weekends} serverNow={season.serverNow} />
        </PageHeader>

        <div className="flex flex-col lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)]">
          <section aria-labelledby="weekends" className="flex min-h-0 flex-col px-5 py-10 lg:px-8 lg:py-6">
            <h2 id="weekends" className="title text-2xl lg:text-[2.25rem]">Weekends</h2>
            <p className="mt-2 text-chalk-soft">Fix a result, a session time or a line-up.</p>
            {season.weekends.length === 0 && <p className="mt-4 text-chalk-soft">The calendar hasn&apos;t been fetched yet.</p>}
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {[last, next].map(
                (w) =>
                  w && (
                    <Link key={w.id} href={`/admin/weekend/${w.round}`} className="flex min-h-28 items-center gap-4 rounded-2xl bg-lift-2 p-5 transition-[transform,filter] duration-150 hover:brightness-95 active:scale-[0.99] lg:min-h-24 lg:py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-chalk-soft">{w === last ? "Latest" : "Next"}, round {w.round}</span>
                        <span className="big mt-1 block text-2xl wrap-break-word lg:text-3xl">{w.name}</span>
                      </span>
                      <TrackOutline location={w.location} className="size-20 shrink-0 lg:size-[min(10svh,7rem)]" />
                    </Link>
                  ),
              )}
            </div>
            <ul className="mt-4 grid grid-cols-2 content-start gap-x-2 gap-y-1 sm:grid-cols-3 lg:min-h-0 lg:flex-1 lg:grid-cols-4 lg:overflow-y-auto min-[120rem]:grid-cols-6">
              {season.weekends.map((w) => (
                <li key={w.id} className="min-w-0">
                  <Link href={`/admin/weekend/${w.round}`} className={cx("flex min-h-14 flex-col rounded-plate px-3 py-1.5 transition-colors duration-150 hover:bg-chalk/10", w.cancelled && "text-chalk-soft")}>
                    <span className="tabular text-sm text-chalk-soft">{w.round}{w.cancelled && ", cancelled"}</span>
                    <span className="leading-snug wrap-break-word">{w.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex min-h-0 flex-col gap-10 bg-lift px-5 py-10 lg:gap-8 lg:overflow-y-auto lg:px-8 lg:py-6">
            <section aria-labelledby="champions">
              <h2 id="champions" className="title text-2xl lg:text-[2.25rem]">Champions</h2>
              <p className="mt-2 mb-4 max-w-[48ch] text-chalk-soft">
                {champion && team ? `${champion.firstName} ${champion.lastName} and ${team.name}.` : "Not set yet. Set them when the season is over."}
              </p>
              <Link href="/admin/champions" className={cx(ACTION, QUIET)}>
                {champion ? "Change champions" : "Set champions"}
              </Link>
            </section>

            <section aria-labelledby="changes">
              <h2 id="changes" className="title text-2xl lg:text-[2.25rem]">Change log</h2>
              <p className="mt-2 mb-4 text-chalk-soft">{recent.length ? "The latest changes. You can both read it." : "Nothing changed yet."}</p>
              {recent.length > 0 && (
                <ul className="mb-5 grid gap-4">
                  {recent.map((entry) => (
                    <li key={entry.id} className="min-w-0 wrap-break-word">
                      <p className="text-sm text-chalk-soft"><LocalTime iso={entry.at} /></p>
                      <p className="mt-1 max-w-[50ch]">
                        {entry.text}
                        {entry.startsAt && <> <LocalTime iso={entry.startsAt} />.</>}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/admin/log" className={cx(ACTION, QUIET)}>Open the change log</Link>
            </section>
          </div>
        </div>
      </div>
    </Screen>
  );
}
