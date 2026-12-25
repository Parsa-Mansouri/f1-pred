import type { Metadata } from "next";
import { LogList } from "@/components/admin/LogList";
import { logEntries } from "@/components/admin/logText";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSeason } from "@/lib/data/season";
import { sides } from "@/lib/view";
import { getAudit, LOG_LIMIT } from "../data";

export const metadata: Metadata = { title: "Change log" };

/** Open to both players, so it must never show anything about a hidden pick or vote. */
export default async function LogPage() {
  const season = await getSeason();
  const rows = await getAudit();
  const admin = sides(season).me.isAdmin;

  return (
    <Screen>
      <LiveRefresh waiting={false} />
      <PageHeader title="Change log" detail="Every correction and change. You can both read it." backHref={admin ? "/admin" : "/"} backLabel={admin ? "Back to admin" : "Back to the season"} />
      <LogList entries={logEntries(rows, season)} />
      {rows.length === LOG_LIMIT && <p className="px-5 py-6 text-sm text-chalk-soft lg:px-8">Showing the latest {LOG_LIMIT} changes.</p>}
    </Screen>
  );
}
