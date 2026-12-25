import Link from "next/link";
import type { Run } from "@/app/admin/data";
import { cx } from "@/components/ui/cx";
import { SESSION_LABEL } from "@/lib/labels";
import type { WeekendBundle } from "@/lib/types";
import { FetchAgain } from "./FetchAgain";
import { LocalTime } from "./LocalTime";
import { ACTION, PRIMARY } from "./styles";

const STALE_MS = 2 * 86_400_000;
const JOB = { calendar: "calendar", results: "result", evidence: "evidence", recheck: "next-day recheck" };

const plain = (message: string | null) =>
  (message ?? "No message was recorded").replace(/\b(OpenF1|Jolpica): /g, "$1 said: ").replace(/race_control/g, "race control")
    .replace(/team_radio/g, "team radio");

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The answer to "is everything fine?" first, then only what isn't. */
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

  const sessions = [...trouble].flatMap(([key, list]) => {
    const [id, kind] = key.split("-");
    const weekend = weekends.find((w) => String(w.id) === id);
    const session = weekend?.sessions.find((s) => s.kind === kind);
    if (!weekend || !session) return [];
    const stuck = session.resultsState === "needs_attention" || list.some((r) => r.status === "needs_attention");
    return [{ key, list, weekend, session, stuck }];
  }).sort((a, b) => Number(b.stuck) - Number(a.stuck));
  const stuck = sessions.filter((s) => s.stuck).length;

  const bad = stuck > 0 || Boolean(calendarFailed) || stale;
  const verdict = stuck
    ? `${count(stuck, "session needs", "sessions need")} you`
    : calendarFailed ? "The calendar check failed"
    : stale ? (newest ? "Nothing fetched for more than two days" : "Nothing fetched yet")
    : sessions.length ? `Still trying ${count(sessions.length, "session", "sessions")}`
    : "Everything is fine";
  // The line under the verdict explains that verdict. Staleness is added if it isn't the headline.
  const old = newest ? "Nothing has been fetched for more than two days." : "Nothing has been fetched yet.";
  const answer = stuck
    ? `Fix the result, or fetch it again.${stale ? ` ${old}` : ""}`
    : calendarFailed ? `It tries again on its own.${stale ? ` ${old}` : ""}`
    : stale ? (newest ? "Check the sources, or enter results by hand." : "The first calendar check and result show up here.")
    : sessions.length ? "Nothing for you to do yet."
    : "Data is coming in and no session needs you.";

  return (
    <section aria-labelledby="health" className="px-5 pb-8 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end lg:gap-16">
        <div>
          <h2 id="health" className={cx("big text-4xl lg:text-5xl", bad && "text-flop")}>{verdict}</h2>
          <p className="mt-3 max-w-[60ch] text-chalk-soft lg:text-lg">{answer}</p>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {[
            { label: "Calendar fetched", at: goodCalendar, none: calendarFailed ? "Last check failed" : "Never" },
            { label: "Results fetched", at: goodResult, none: "Never" },
          ].map(({ label, at, none }) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-chalk-soft">{label}</dt>
              <dd className="mt-1 min-h-12 text-lg leading-snug">{at ? <LocalTime iso={at} /> : none}</dd>
            </div>
          ))}
        </dl>
      </div>

      {calendarFailed && (
        <p className="mt-4 max-w-[60ch] wrap-break-word">
          <span className="font-medium text-flop">Calendar: </span>
          {plain(calendarFailed.message!.replace("Calendar sync failed: ", ""))}
        </p>
      )}

      {sessions.length > 0 && (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 lg:max-h-[26svh] lg:overflow-y-auto min-[100rem]:grid-cols-3">
          {sessions.map(({ key, list, weekend, session, stuck }, i) => {
            const what = `${weekend.name} ${SESSION_LABEL[session.kind].toLowerCase()}`;
            return (
              <li key={key} className="flex flex-col rounded-2xl bg-lift p-5 wrap-break-word">
                <p className={cx("text-sm font-medium", stuck && "text-flop")}>{stuck ? "Needs you" : "Still trying"}</p>
                <h3 className="big mt-1 text-2xl">{what}</h3>
                <div className="mt-2 mb-4 flex flex-col gap-2 text-chalk-soft">
                  {list.length === 0 && <p>An override gives two drivers the same position. Fix the result.</p>}
                  {list.map((run) => (
                    <p key={run.id}>
                      The {JOB[run.job]} failed after {count(run.attempts, "try", "tries")}. {plain(run.message)}
                      {run.status === "retry" && (
                        <>
                          {" "}Next try <LocalTime iso={run.next_attempt_at} />.
                        </>
                      )}
                    </p>
                  ))}
                </div>
                <div className="mt-auto grid grid-cols-2 gap-2">
                  <Link href={`/admin/weekend/${weekend.round}/results/${session.kind}`} className={cx(ACTION, i === 0 ? PRIMARY : "bg-chalk/10 hover:bg-chalk/18")}>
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
