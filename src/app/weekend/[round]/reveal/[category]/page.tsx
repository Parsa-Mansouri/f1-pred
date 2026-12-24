import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryReveal } from "@/components/reveal/CategoryReveal";
import { PageHeader } from "@/components/ui/PageHeader";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";

export const metadata: Metadata = { title: "Reveal" };

export default async function RevealPage({ params }: PageProps<"/weekend/[round]/reveal/[category]">) {
  const { round, category: param } = await params;
  const { season, weekend } = await getWeekend(round);
  const category = weekendCategories(weekend.hasSprint).find((c) => c === param);
  const state = weekend.categories.find((s) => s.category === category);
  if (!category || category === "pwhat" || !state?.revealed || state.voided || weekend.cancelled) notFound();

  return (
    <>
      <PageHeader
        title={CATEGORY_LABEL[category]}
        backHref={`/weekend/${weekend.round}/pick/${category}`}
        backLabel="Back to the comparison"
      />
      <CategoryReveal season={season} weekend={weekend} state={state} scores={await getScores()} category={category} replay />
    </>
  );
}
