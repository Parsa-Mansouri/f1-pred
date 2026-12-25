import type { Metadata } from "next";
import Link from "next/link";
import { Health } from "@/components/admin/Health";
import { LocalTime } from "@/components/admin/LocalTime";
import { logEntries } from "@/components/admin/logText";
import { ACTION, QUIET } from "@/components/admin/styles";
import { TrackOutline } from "@/components/admin/TrackOutline";
import { Band } from "@/components/season/Band";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAdmin, getAudit, getRuns } from "./data";

export const metadata: Metadata = { title: "Admin" };

const short = (name: string) => name.replace(/ Grand Prix$/, "");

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
      <PageHeader title="Admin" backHref="/" backLabel="Back to the season" />
      <Health runs={runs} weekends={season.weekends} serverNow={season.serverNow} />

      <Band raised title="Weekends" answer="Fix a result, a session time or a line-up.">
        {season.weekends.length === 0 && <p className="text-chalk-soft">The calendar hasn&apos;t been fetched yet.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {[last, next].map(
            (w) =>
              w && (
                <Link key={w.id} href={`/admin/weekend/${w.round}`} className="flex min-h-32 items-center gap-4 rounded-2xl bg-lift-2 p-5 transition-[transform,filter] duration-150 hover:brightness-115 active:scale-[0.99] lg:p-7">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-chalk-soft">{w === last ? "Latest" : "Next"}, round {w.round}</span>
                    <span className="big mt-1 block text-2xl wrap-break-word lg:text-4xl">{short(w.name)}</span>
                  </span>
                  <TrackOutline location={w.location} className="size-20 shrink-0 lg:size-28" />
                </Link>
              ),
          )}
        </div>
        <ul className="mt-6 grid grid-cols-3 gap-x-2 gap-y-1 sm:grid-cols-4 lg:grid-cols-6 min-[100rem]:grid-cols-8">
          {season.weekends.map((w) => (
            <li key={w.id} className="min-w-0">
              <Link href={`/admin/weekend/${w.round}`} className={cx("flex min-h-14 flex-col rounded-plate px-3 py-2 transition-colors duration-150 hover:bg-white/10", w.cancelled && "text-chalk-soft")}>
                <span className="tabular text-sm text-chalk-soft">{w.round}{w.cancelled && ", cancelled"}</span>
                <span className="leading-snug wrap-break-word">{short(w.name)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Band>

      <Band
        title="Champions"
        answer={champion && team ? `${champion.firstName} ${champion.lastName} and ${team.name}.` : "Not set yet. Set them when the season is over."}
      >
        <Link href="/admin/champions" className={cx(ACTION, QUIET)}>
          {champion ? "Change champions" : "Set champions"}
        </Link>
      </Band>

      <Band raised title="Change log" answer={recent.length ? "The latest changes. You can both read it." : "Nothing changed yet."}>
        {recent.length > 0 && (
          <ul className="mb-6 grid gap-6 lg:grid-cols-3 lg:gap-10">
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
      </Band>
    </Screen>
  );
}
