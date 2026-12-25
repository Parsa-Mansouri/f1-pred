import type { Metadata } from "next";
import Link from "next/link";
import { Health } from "@/components/admin/Health";
import { ROW } from "@/components/admin/styles";
import { WeekendChooser } from "@/components/admin/WeekendChooser";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAdmin, getRuns } from "./data";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const season = await getAdmin();
  const runs = await getRuns();
  const started = season.weekends.filter((w) =>
    w.sessions.some((s) => Date.parse(s.startsAt) <= Date.parse(season.serverNow)),
  );
  const last = started.at(-1);
  const next = season.weekends.find((w) => !w.cancelled && w.round > (last?.round ?? 0));

  return (
    <Screen>
      <LiveRefresh waiting={runs.some((r) => r.status === "running")} />
      <PageHeader title="Admin" backHref="/" backLabel="Back to the season" />
      <div className="flex flex-col gap-6 px-4 pt-2 pb-4">
        <Health runs={runs} weekends={season.weekends} serverNow={season.serverNow} />

        <section aria-labelledby="fix">
          <h2 id="fix" className="pb-1.5 font-bold">Fix something</h2>
          <ul className="flex flex-col gap-1.5">
            {[last, next].map(
              (w) =>
                w && (
                  <li key={w.id}>
                    <Link href={`/admin/weekend/${w.round}`} className={ROW}>
                      <span className="display w-8 shrink-0 text-center text-2xl">{w.round}</span>
                      <span className="min-w-0 flex-1 font-semibold wrap-break-word">{w.name}</span>
                      <span className="shrink-0 text-sm text-chalk-soft">{w === last ? "Latest" : "Next"}</span>
                    </Link>
                  </li>
                ),
            )}
            <li>
              <Link href="/admin/champions" className={ROW}>
                <span className="font-semibold">Season champions</span>
              </Link>
            </li>
            <li>
              <Link href="/admin/log" className={ROW}>
                <span className="min-w-0 flex-1 font-semibold">Change log</span>
                <span className="text-sm text-chalk-soft">Both of you can see it</span>
              </Link>
            </li>
          </ul>
        </section>
      </div>
      <WeekendChooser weekends={season.weekends.map((w) => ({ round: w.round, name: w.name, cancelled: w.cancelled }))} />
    </Screen>
  );
}
