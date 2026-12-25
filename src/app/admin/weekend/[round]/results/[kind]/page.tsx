import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultEditor, type EditorRow } from "@/components/admin/ResultEditor";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { SESSION_LABEL } from "@/lib/labels";
import { getAdmin, getSources } from "../../../../data";

export const metadata: Metadata = { title: "Admin: result" };

export default async function AdminResultPage({ params }: PageProps<"/admin/weekend/[round]/results/[kind]">) {
  const season = await getAdmin();
  const { round, kind } = await params;
  const weekend = season.weekends.find((w) => String(w.round) === round);
  const session = weekend?.sessions.find((s) => s.kind === kind);
  if (!weekend || !session) notFound();

  const { source, reason } = await getSources(weekend.id, session.kind);
  const results = weekend.results[session.kind] ?? [];
  const ids = new Set([...results.map((r) => r.driverId), ...weekend.entries.map((e) => e.driverId)]);
  const rows: EditorRow[] = [...ids]
    .map((driverId) => {
      const result = results.find((r) => r.driverId === driverId);
      const entry = weekend.entries.find((e) => e.driverId === driverId);
      return {
        driverId,
        constructorId: result?.constructorId ?? entry!.constructorId,
        position: result?.position ?? null,
        grid: result?.grid ?? null,
        status: result?.status ?? null,
        overridden: result?.overridden ?? false,
        source: source[driverId] ?? null,
        reason: reason[driverId] ?? null,
        entered: Boolean(entry),
      };
    })
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.driverId.localeCompare(b.driverId));

  return (
    <Screen>
      <PageHeader
        title={`${weekend.name.replace(" Grand Prix", "")} ${SESSION_LABEL[session.kind].toLowerCase()}`}
        detail={`${results.length ? "Correct a few drivers, or enter the whole result." : "No result yet. Enter it here."}${rows.some((r) => r.overridden) ? ` ${rows.filter((r) => r.overridden).length} overridden.` : ""}`}
        backHref={`/admin/weekend/${weekend.round}`}
        backLabel={`Back to ${weekend.name}`}
      />
      <ResultEditor
        key={`${weekend.id}-${session.kind}`}
        weekendId={weekend.id}
        kind={session.kind}
        started={Date.parse(session.startsAt) <= Date.parse(season.serverNow)}
        rows={rows}
        entries={weekend.entries}
        drivers={season.drivers}
        constructors={season.constructors}
      />
    </Screen>
  );
}
