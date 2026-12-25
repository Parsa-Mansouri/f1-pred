import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FetchAgain } from "@/components/admin/FetchAgain";
import { LocalTime } from "@/components/admin/LocalTime";
import { SessionTime } from "@/components/admin/SessionTime";
import { ACTION, QUIET } from "@/components/admin/styles";
import { TrackOutline } from "@/components/admin/TrackOutline";
import { placeFor } from "@/components/scene/places";
import { Band } from "@/components/ui/Band";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/PageHeader";
import { SESSION_LABEL } from "@/lib/labels";
import { CATEGORY_SESSION, type ResultsState } from "@/lib/types";
import { getAdmin, getSessionRows } from "../../data";

export const metadata: Metadata = { title: "Admin: weekend" };

const STATE: Record<ResultsState, string> = {
  pending: "No result yet",
  provisional: "Provisional result",
  final: "Final result",
  needs_attention: "Result needs attention",
};

export default async function AdminWeekendPage({ params }: PageProps<"/admin/weekend/[round]">) {
  const season = await getAdmin();
  const { round } = await params;
  const weekend = season.weekends.find((w) => String(w.round) === round);
  if (!weekend) notFound();
  const times = await getSessionRows(weekend.id);
  const now = Date.parse(season.serverNow);

  return (
    <Screen>
      <LiveRefresh waiting={false} />
      <PageHeader
        title={weekend.name}
        detail={`Round ${weekend.round}, ${placeFor(weekend.location).name}`}
        backHref="/admin"
        backLabel="Back to admin"
        aside={weekend.cancelled ? <Badge kind="cancelled" /> : <TrackOutline location={weekend.location} className="size-16 lg:size-24" />}
      />
      <div className={cx("grid gap-3 px-5 pb-10 lg:px-8 lg:pb-16", weekend.sessions.length > 2 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
        {weekend.sessions.map((session) => {
          const row = times.find((t) => t.kind === session.kind);
          const started = Date.parse(session.startsAt) <= now;
          const closed = weekend.categories.some(
            (c) => CATEGORY_SESSION[c.category] === session.kind && (c.closedAt || Date.parse(c.deadlineAt) <= now),
          );
          const what = `${weekend.name} ${SESSION_LABEL[session.kind].toLowerCase()}`;
          const top = (weekend.results[session.kind] ?? [])
            .filter((r) => r.position !== null)
            .sort((a, b) => a.position! - b.position!)
            .slice(0, 3);
          return (
            <section key={session.kind} aria-labelledby={`s-${session.kind}`} className="flex min-w-0 flex-col rounded-2xl bg-lift p-5 lg:p-7">
              <div className="flex items-center justify-between gap-2">
                <h2 id={`s-${session.kind}`} className="big text-2xl lg:text-4xl">{SESSION_LABEL[session.kind]}</h2>
                {session.cancelled && <Badge kind="cancelled" />}
              </div>
              <p className="mt-2 min-h-6"><LocalTime iso={session.startsAt} /></p>
              <p className={session.resultsState === "needs_attention" ? "font-medium text-flop" : "text-chalk-soft"}>
                {STATE[session.resultsState]}
              </p>
              <ol className="mt-4 mb-5 flex min-h-24 flex-col justify-center gap-1">
                {top.map((r) => (
                  <li key={r.driverId} className="flex min-w-0 items-center gap-3">
                    <span className="tabular w-4 text-sm text-chalk-soft">{r.position}</span>
                    <span aria-hidden className="h-5 w-1 shrink-0 rounded-full" style={{ background: season.constructors.find((c) => c.id === r.constructorId)?.colour }} />
                    <span className="truncate text-lg">{season.drivers.find((d) => d.id === r.driverId)?.lastName}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <Link href={`/admin/weekend/${weekend.round}/results/${session.kind}`} className={cx(ACTION, QUIET)}>
                  {top.length ? "Fix result" : "Enter result"}
                </Link>
                <FetchAgain weekendId={weekend.id} kind={session.kind} what={what} />
                {row && (
                  <SessionTime
                    weekendId={weekend.id}
                    kind={session.kind}
                    what={what}
                    startsAt={session.startsAt}
                    calendarStartsAt={row.starts_at}
                    adminStartsAt={row.admin_starts_at}
                    serverNow={season.serverNow}
                    cancelled={session.cancelled}
                    closed={closed}
                    started={started}
                    hasResults={Boolean(weekend.results[session.kind]?.length)}
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Band raised title="Line-up" answer={`${weekend.entries.length} drivers entered for this weekend.`}>
        <ul aria-hidden className="mb-6 flex h-10 max-w-2xl items-stretch gap-1.5">
          {weekend.entries
            .toSorted((a, b) => a.constructorId.localeCompare(b.constructorId))
            .map((e) => (
              <li key={e.driverId} className="min-w-0 flex-1 rounded-full" style={{ background: season.constructors.find((c) => c.id === e.constructorId)?.colour }} />
            ))}
        </ul>
        <Link href={`/admin/weekend/${weekend.round}/lineup`} className={cx(ACTION, QUIET)}>Change the line-up</Link>
      </Band>
    </Screen>
  );
}
