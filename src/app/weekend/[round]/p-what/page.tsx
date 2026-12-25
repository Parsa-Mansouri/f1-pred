import type { Metadata } from "next";
import Link from "next/link";
import { Compare } from "@/components/pwhat/Compare";
import { PWhatGame } from "@/components/pwhat/PWhatGame";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { BottomBar } from "@/components/ui/BottomBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getPWhatState, getScores, getWeekend } from "@/lib/data/season";
import { isOpen, sides } from "@/lib/view";

export const metadata: Metadata = { title: "P-What" };

export default async function PWhatPage({ params }: PageProps<"/weekend/[round]/p-what">) {
  const { season, weekend } = await getWeekend((await params).round);
  const { me, them } = sides(season);
  const back = `/weekend/${weekend.round}` as const;
  const state = weekend.categories.find((c) => c.category === "pwhat");

  if (!state || state.voided || weekend.cancelled) {
    return (
      <>
        <PageHeader title="P-What" backHref={back} backLabel="Back to the weekend" />
        <EmptyState title={state ? "No P-What here" : "Not open yet"}>
          {state ? "This race was cancelled, so nobody scores for it." : "P-What opens once this weekend has a race time."}
        </EmptyState>
        <BottomBar>
          <Link href={back} className="rounded-plate inline-flex min-h-14 items-center justify-center bg-chalk px-5 font-bold text-night">
            Back to the weekend
          </Link>
        </BottomBar>
      </>
    );
  }

  const game = await getPWhatState(weekend.id);
  const open = isOpen(state, season.serverNow);
  const scores = state.revealed ? (await getScores()).weekends.find((w) => w.weekendId === weekend.id) : undefined;

  return (
    <>
      <PageHeader
        title="P-What"
        backHref={back}
        backLabel="Back to the weekend"
      />
      <PWhatGame
        key={weekend.id}
        weekendId={weekend.id}
        backHref={back}
        game={game}
        open={open}
        player={me.slot}
        otherName={them.name}
        constructors={season.constructors.filter((c) => weekend.entries.some((e) => e.constructorId === c.id))}
        drivers={season.drivers.filter((d) => weekend.entries.some((e) => e.driverId === d.id))}
        entries={weekend.entries}
        lockTimer={
          <LockCountdown
            key={state.deadlineAt}
            target={state.deadlineAt}
            serverNow={season.serverNow}
            label="P-What locks"
            className="text-xl text-chalk"
          />
        }
        comparison={scores ? <Compare season={season} weekend={weekend} scores={scores.players} /> : null}
      />
    </>
  );
}
