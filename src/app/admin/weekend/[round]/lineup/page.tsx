import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LineupEditor } from "@/components/admin/LineupEditor";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAdmin } from "../../../data";

export const metadata: Metadata = { title: "Admin: line-up" };

export default async function AdminLineupPage({ params }: PageProps<"/admin/weekend/[round]/lineup">) {
  const season = await getAdmin();
  const { round } = await params;
  const weekend = season.weekends.find((w) => String(w.round) === round);
  if (!weekend) notFound();
  const withResults = Object.values(weekend.results).flat().map((r) => r.driverId);

  return (
    <Screen>
      <LiveRefresh waiting={false} />
      <PageHeader title="Line-up" backHref={`/admin/weekend/${weekend.round}`} backLabel={`Back to ${weekend.name}`} />
      <p className="px-4 text-sm text-chalk-soft">{weekend.name} only. Other weekends stay as they are.</p>
      <LineupEditor
        weekendId={weekend.id}
        weekendName={weekend.name}
        entries={weekend.entries}
        drivers={season.drivers}
        constructors={season.constructors}
        withResults={[...new Set(withResults)]}
      />
    </Screen>
  );
}
