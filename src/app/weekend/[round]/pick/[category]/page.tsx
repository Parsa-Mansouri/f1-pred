import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BoldPicker } from "@/components/pick/BoldPicker";
import { UnsentDraft } from "@/components/pick/Draft";
import { draftKey } from "@/components/pick/draftKey";
import { TargetPicker } from "@/components/pick/TargetPicker";
import { TopListPicker } from "@/components/pick/TopListPicker";
import { CategoryReveal } from "@/components/reveal/CategoryReveal";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Badge } from "@/components/ui/Badge";
import { BottomBar } from "@/components/ui/BottomBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { MAIN_LINK } from "@/components/ui/links";
import { PageHeader } from "@/components/ui/PageHeader";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import { TOP_LIST_SIZE } from "@/lib/scoring/score";
import { isOpen, sides } from "@/lib/view";

type Props = PageProps<"/weekend/[round]/pick/[category]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const label = Object.entries(CATEGORY_LABEL).find(([key]) => key === category)?.[1];
  return { title: label ?? "Pick" };
}

export default async function PickPage({ params }: Props) {
  const { round, category: param } = await params;
  const { season, weekend } = await getWeekend(round);
  const category = weekendCategories(weekend.hasSprint).find((c) => c === param);
  if (!category) notFound();
  if (category === "pwhat") redirect(`/weekend/${weekend.round}/p-what`);

  const base = `/weekend/${weekend.round}`;
  const state = weekend.categories.find((s) => s.category === category);
  const { me, them } = sides(season);
  const header = (aside?: React.ReactNode) => (
    <PageHeader title={CATEGORY_LABEL[category]} detail={weekend.name} backHref={base} backLabel={`Back to the ${weekend.name}`} aside={aside} />
  );

  if (weekend.cancelled || state?.voided || !state) {
    const cancelled = weekend.cancelled || state?.voided;
    return (
      <>
        {header(cancelled ? <Badge kind="cancelled" /> : undefined)}
        <EmptyState title={cancelled ? "Session cancelled" : "Not open yet"}>
          {cancelled ? "Nobody scores this one." : "This pick opens once the session times are in."}
        </EmptyState>
        <BottomBar>
          <Link
            href={base}
            className={MAIN_LINK}
          >
            Back to the weekend
          </Link>
        </BottomBar>
      </>
    );
  }

  const locked = state.lockedBy.includes(me.id);
  const open = isOpen(state, season.serverNow);
  const draft = draftKey(me.id, weekend.id, category);

  if (locked || state.revealed || !open) {
    return (
      <>
        {header(<Badge kind={locked ? "locked" : "missed"} />)}
        {!locked && <UnsentDraft draft={draft} drivers={season.drivers} constructors={season.constructors} />}
        <CategoryReveal season={season} weekend={weekend} state={state} scores={await getScores()} category={category} />
      </>
    );
  }

  const locker = state.lockedBy.includes(them.id) ? them.name : null;
  const shared = { weekendId: weekend.id, player: me.slot, draft, locker };
  const lists = { constructors: season.constructors, drivers: season.drivers, entries: weekend.entries };

  const topList = category !== "bold" && category !== "flop" && category !== "surprise";
  const countdown = (className: string) => (
    <LockCountdown key={state.deadlineAt} target={state.deadlineAt} serverNow={season.serverNow} label={`${CATEGORY_LABEL[category]} locks`} className={className} />
  );

  return (
    <>
      {/* Picks up a moved deadline or a cancelled session when you come back to the tab. */}
      <LiveRefresh waiting={false} />
      {topList ? null : header(
        <div className="text-right">
          <p aria-hidden className="text-sm text-chalk-soft">Locks in</p>
          {countdown("text-lg lg:text-2xl")}
        </div>,
      )}
      {category === "bold" ? (
        <BoldPicker key={draft} {...shared} otherName={them.name} />
      ) : category === "flop" || category === "surprise" ? (
        <TargetPicker key={draft} {...shared} {...lists} category={category} otherName={them.name} />
      ) : (
        <TopListPicker
          key={draft}
          {...shared}
          {...lists}
          category={category}
          size={TOP_LIST_SIZE[category]}
          noun={`top ${TOP_LIST_SIZE[category]}`}
          title={CATEGORY_LABEL[category]}
          weekendName={weekend.name}
          backHref={base}
          countdown={
            <div className="flex items-baseline gap-2 lg:block">
              <p aria-hidden className="text-sm lg:text-base min-[100rem]:text-xl">Locks in</p>
              {countdown("big text-lg lg:text-[clamp(1.6rem,2.2vw,3.5rem)]")}
            </div>
          }
        />
      )}
    </>
  );
}
