import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FetchAgain } from "@/components/admin/FetchAgain";
import { LocalTime } from "@/components/admin/LocalTime";
import { SessionTime } from "@/components/admin/SessionTime";
import { ACTION, QUIET, ROW } from "@/components/admin/styles";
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
        backHref="/admin"
        backLabel="Back to admin"
        aside={weekend.cancelled ? <Badge kind="cancelled" /> : undefined}
      />
      <div className="flex flex-col gap-6 px-4 pt-2 pb-6">
        {weekend.sessions.map((session) => {
          const row = times.find((t) => t.kind === session.kind);
          const started = Date.parse(session.startsAt) <= now;
          const closed = weekend.categories.some(
            (c) => CATEGORY_SESSION[c.category] === session.kind && (c.closedAt || Date.parse(c.deadlineAt) <= now),
          );
          return (
            <section key={session.kind} aria-labelledby={`s-${session.kind}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 id={`s-${session.kind}`} className="display text-2xl">{SESSION_LABEL[session.kind]}</h2>
                {session.cancelled && <Badge kind="cancelled" />}
              </div>
              <p className="min-h-6">
                <LocalTime iso={session.startsAt} />
              </p>
              <p className="pb-2 text-sm text-chalk-soft">{STATE[session.resultsState]}</p>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/admin/weekend/${weekend.round}/results/${session.kind}`}
                  className={cx(ACTION, QUIET)}
                >
                  Fix result
                </Link>
                <FetchAgain
                  weekendId={weekend.id}
                  kind={session.kind}
                  what={`${weekend.name} ${SESSION_LABEL[session.kind].toLowerCase()}`}
                />
                {row && (
                  <SessionTime
                    weekendId={weekend.id}
                    kind={session.kind}
                    what={`${weekend.name} ${SESSION_LABEL[session.kind].toLowerCase()}`}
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
        <Link href={`/admin/weekend/${weekend.round}/lineup`} className={ROW}>
          <span className="min-w-0 flex-1 font-semibold">Line-up</span>
          <span className="text-sm text-chalk-soft">{weekend.entries.length} drivers</span>
        </Link>
      </div>
    </Screen>
  );
}
