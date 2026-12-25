import type { Metadata } from "next";
import { calendar } from "@/components/season/stats";
import { TitleBoard } from "@/components/season/TitleBoard";
import { TitlePicker } from "@/components/season/TitlePicker";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Screen } from "@/components/shell/Screen";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSeason } from "@/lib/data/season";
import { sides } from "@/lib/view";

export const metadata: Metadata = { title: "Title picks" };

export default async function TitlePage() {
  const season = await getSeason();
  const { me, them } = sides(season);
  const { title } = season;
  const entries = calendar(season.weekends)[0]?.entries ?? [];
  const locked = title.lockedBy.includes(me.id);
  const closed =
    title.closedAt !== null || (title.deadlineAt !== null && Date.parse(season.serverNow) >= Date.parse(title.deadlineAt));
  const ready = title.deadlineAt !== null && entries.length > 0;
  const picking = !locked && !closed && ready;

  return (
    <Screen>
      <LiveRefresh waiting={!title.revealed && (locked || closed)} />
      <PageHeader
        title="Title picks"
        backHref="/?view=season"
        backLabel="Back to the season"
        detail={picking ? "Your champions for the year." : undefined}
        aside={
          !closed && !title.revealed && title.deadlineAt ? (
            <p className="flex items-baseline gap-2 text-sm text-chalk-soft">Locks in <LockCountdown
              key={title.deadlineAt}
              target={title.deadlineAt}
              serverNow={season.serverNow}
              label="Title picks lock"
              className="text-lg text-chalk"
            /></p>
          ) : undefined
        }
      />

      {picking ? (
        <TitlePicker constructors={season.constructors} drivers={season.drivers} entries={entries} player={me.slot} />
      ) : !locked && !closed ? (
        <EmptyState title="Not open yet">Title picks open once the calendar and drivers for the season are in.</EmptyState>
      ) : (
        <>
          {(!locked || !title.revealed) && (
            <div className="gutter pb-3">
              {!locked ? (
                <Notice title="You missed the deadline">Title picks are closed, so there are no title points for you this season.</Notice>
              ) : (
                <Notice title="Your picks are locked">
                  {them.name}&apos;s stay hidden until they lock too, or the deadline passes.
                </Notice>
              )}
            </div>
          )}
          <TitleBoard season={season} />
        </>
      )}
    </Screen>
  );
}
