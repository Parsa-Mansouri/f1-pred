import type { Metadata } from "next";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Badge } from "@/components/ui/Badge";
import { EvidenceView } from "@/components/verdict/EvidenceView";
import { carsFor } from "@/components/verdict/facts";
import { owedVerdict } from "@/components/weekend/owed";
import { getEvidence, getWeekend } from "@/lib/data/season";
import type { SessionKind } from "@/lib/types";
import { isWaiting } from "@/lib/view";

export const metadata: Metadata = { title: "Evidence" };

export default async function EvidencePage({ params }: PageProps<"/weekend/[round]/evidence">) {
  const { season, weekend } = await getWeekend((await params).round);
  const kinds: SessionKind[] = weekend.hasSprint ? ["race", "qualifying", "sprint"] : ["race", "qualifying"];
  const loaded = await Promise.all(kinds.map((kind) => getEvidence(weekend.id, kind)));
  const published = kinds.filter((kind) => weekend.results[kind]?.length);
  const changed = weekend.sessions.some((s) => s.resultsChangedAt);
  const provisional = weekend.sessions.some((s) => s.resultsState === "provisional" && !s.cancelled);

  const { vote, toRule } = owedVerdict(season, weekend);

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend)} />
      <EvidenceView
        weekendName={weekend.name}
        base={`/weekend/${weekend.round}`}
        drivers={season.drivers}
        cars={{
          race: carsFor(season, weekend, "race"),
          sprint: weekend.hasSprint ? carsFor(season, weekend, "sprint") : undefined,
        }}
        evidence={Object.fromEntries(kinds.map((kind, i) => [kind, loaded[i]]))}
        published={published}
        verdictLabel={vote || toRule ? "Give your verdict" : "See the verdict"}
        cancelled={kinds.filter((kind) => weekend.cancelled || weekend.sessions.find((s) => s.kind === kind)?.cancelled)}
        badge={changed ? <Badge kind="changed">Changed</Badge> : provisional ? <Badge kind="provisional" /> : undefined}
      />
    </>
  );
}
