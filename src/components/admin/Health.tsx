import Link from "next/link";
import { Notice } from "@/components/ui/Notice";
import type { Run } from "@/app/admin/data";
import { SESSION_LABEL } from "@/lib/labels";
import type { WeekendBundle } from "@/lib/types";
import { FetchAgain } from "./FetchAgain";
import { LocalTime } from "./LocalTime";

const STALE_MS = 2 * 86_400_000;
const JOB = { calendar: "calendar", results: "result", evidence: "evidence", recheck: "next-day recheck" };

const plain = (message: string | null) =>
  (message ?? "No message was recorded").replace(/\b(OpenF1|Jolpica): /g, "$1 said: ").replace(/race_control/g, "race control")
    .replace(/team_radio/g, "team radio");

export function Health({ runs, weekends, serverNow }: { runs: Run[]; weekends: WeekendBundle[]; serverNow: string }) {
  const done = runs.filter((r) => r.status === "done" && r.finished_at);
  const goodCalendar = done.find((r) => r.job === "calendar" && r.message?.startsWith("Synced"))?.finished_at ?? null;
  const lastFailure = runs.find((r) => r.job === "calendar" && r.finished_at && r.message?.startsWith("Calendar sync failed"));
  const calendarFailed =
    lastFailure && (!goodCalendar || Date.parse(lastFailure.finished_at!) > Date.parse(goodCalendar)) ? lastFailure : null;
  const goodResult = done.find((r) => r.job !== "calendar" && r.job !== "evidence" && r.message?.startsWith("Saved"))?.finished_at ?? null;
  const newest = Math.max(...[goodCalendar, goodResult].map((at) => (at ? Date.parse(at) : 0)));
  const stale = Date.parse(serverNow) - newest > STALE_MS;

  // One block per session, however many of its runs are struggling.
  const trouble = new Map<string, Run[]>();
  for (const run of runs) {
    if (run.status !== "needs_attention" && run.status !== "retry") continue;
    const key = `${run.weekend_id}-${run.kind}`;
    trouble.set(key, [...(trouble.get(key) ?? []), run]);
  }
  // An override clashing with a fetched position raises this without a failed run.
  for (const w of weekends) {
    for (const s of w.sessions) {
      const key = `${w.id}-${s.kind}`;
      if (s.resultsState === "needs_attention" && !trouble.has(key)) trouble.set(key, []);
    }
  }

  return (
    <section aria-labelledby="health" className="flex flex-col gap-2">
      <h2 id="health" className="font-bold">Data</h2>
      {stale && (
        <Notice kind="error" title="Nothing fetched for more than two days">
          {newest ? "Check the sources, or enter results by hand." : "Nothing has been fetched yet."}
        </Notice>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="font-semibold">Calendar</dt>
        <dd>{goodCalendar ? <LocalTime iso={goodCalendar} /> : calendarFailed ? "Last check failed" : "Never fetched"}</dd>
        <dt className="font-semibold">Results</dt>
        <dd>{goodResult ? <LocalTime iso={goodResult} /> : "Never fetched"}</dd>
      </dl>
      {calendarFailed && (
        <Notice kind="error" title="The last calendar check failed">
          <p>{plain(calendarFailed.message!.replace("Calendar sync failed: ", ""))}</p>
          <p>It tries again on its own.</p>
        </Notice>
      )}
      {trouble.size === 0 ? (
        <p className="text-sm text-chalk-soft">No session needs you right now.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...trouble].map(([key, list]) => {
            const [id, kind] = key.split("-");
            const weekend = weekends.find((w) => String(w.id) === id);
            const session = weekend?.sessions.find((s) => s.kind === kind);
            if (!weekend || !session) return null;
            const stuck = session.resultsState === "needs_attention" || list.some((r) => r.status === "needs_attention");
            const what = `${weekend.name} ${SESSION_LABEL[session.kind].toLowerCase()}`;
            return (
              <li key={key} className="rounded-plate bg-lift p-3 shadow-[inset_0_0_0_1px_var(--color-rule)] wrap-break-word">
                <p className="font-bold">{what}</p>
                <p className={stuck ? "text-sm font-semibold text-flop" : "text-sm font-semibold"}>
                  {stuck ? "Needs you" : "Still trying"}
                </p>
                {list.length === 0 && <p className="text-sm">An override gives two drivers the same position. Fix the result.</p>}
                {list.map((run) => (
                  <p key={run.id} className="text-sm">
                    The {JOB[run.job]} failed after {run.attempts} {run.attempts === 1 ? "try" : "tries"}. {plain(run.message)}
                    {run.status === "retry" && (
                      <>
                        {" "}Next try <LocalTime iso={run.next_attempt_at} />.
                      </>
                    )}
                  </p>
                ))}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    href={`/admin/weekend/${weekend.round}/results/${session.kind}`}
                    className="rounded-plate inline-flex min-h-12 items-center justify-center bg-chalk px-3 font-bold text-night"
                  >
                    Fix result
                  </Link>
                  <FetchAgain weekendId={weekend.id} kind={session.kind} what={what} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
