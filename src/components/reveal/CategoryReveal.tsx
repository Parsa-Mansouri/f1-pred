import { ForgetDraft } from "@/components/pick/Draft";
import { draftKey } from "@/components/pick/draftKey";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { carPhoto } from "@/lib/cars/photos";
import { CATEGORY_LABEL, weekendCategories } from "@/lib/labels";
import { TOP_LIST_SIZE, type TopListCategory } from "@/lib/scoring/score";
import type { CategoryState, ScoreLine, SeasonBundle, SeasonScore, WeekendBundle } from "@/lib/types";
import { constructorMap, driverMap, isOpen, sides, teamOf } from "@/lib/view";
import { RevealBoard, type BoardSide } from "./RevealBoard";
import type { NextAction, SideInfo } from "./shared";
import { VerdictReveal, type Call, type CallSide } from "./VerdictReveal";

export type PickCategory = Exclude<CategoryState["category"], "pwhat">;

/** Where to go next: the soonest open pick you haven't locked, else back to the weekend. */
function nextAction(season: SeasonBundle, weekend: WeekendBundle, current: PickCategory): NextAction {
  const base = `/weekend/${weekend.round}`;
  const next = weekendCategories(weekend.hasSprint)
    .flatMap((c) => weekend.categories.find((s) => s.category === c) ?? [])
    .filter((s) => s.category !== current && isOpen(s, season.serverNow) && !s.lockedBy.includes(season.viewerId))
    .sort((a, b) => Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt))[0];
  if (!next) return { href: base, label: "Back to the weekend" };
  if (next.category === "pwhat") return { href: `${base}/p-what`, label: "Play P-What" };
  return {
    href: `${base}/pick/${next.category}`,
    label: `Pick ${CATEGORY_LABEL[next.category].replace(/^[A-Z]/, (c) => c.toLowerCase())}`,
  };
}

/** Everything after your own pick is locked, or after the deadline. */
export function CategoryReveal({ season, weekend, state, scores, category, replay = false }: {
  season: SeasonBundle;
  weekend: WeekendBundle;
  state: CategoryState;
  scores: SeasonScore;
  category: PickCategory;
  replay?: boolean;
}) {
  const { me, left, right } = sides(season);
  const score = scores.weekends.find((s) => s.weekendId === weekend.id);
  const drivers = driverMap(season);
  const constructors = constructorMap(season);

  // Past the deadline an unlocked side has missed it, even before the server closes the category.
  const over = !isOpen(state, season.serverNow);
  const both = [left, right].map((player) => {
    const pick = state.revealed ? state.picks[player.id] : state.picks[me.id] && player.id === me.id ? state.picks[me.id] : undefined;
    const lines: ScoreLine[] = score?.players[player.id]?.lines.filter((l) => l.category === category) ?? [];
    const scored = lines.filter((l) => l.outcome === "exact" || l.outcome === "near" || l.outcome === "miss");
    const locked = state.lockedBy.includes(player.id);
    const info: SideInfo = {
      name: player.name,
      slot: player.slot,
      sealed: !state.revealed && player.id !== me.id && (locked || !over),
      locked,
      missed: !locked && (state.revealed || over),
      total: scored.length ? scored.reduce((sum, l) => sum + l.points, 0) : null,
    };
    return { info, pick, lines };
  });

  const seenKey = `seen:${me.id}:${weekend.id}:${category}`;
  const common = {
    seenKey,
    replay,
    me: me.slot,
    next: nextAction(season, weekend, category),
    replayHref: !replay && state.revealed ? `/weekend/${weekend.round}/reveal/${category}` : undefined,
  };
  const photoOf = (driverId: string) => {
    const entry = weekend.entries.find((e) => e.driverId === driverId);
    return entry ? carPhoto("grid", entry.constructorId, entry.carNumber) : null;
  };
  const outcomeOf = { exact: "hit", near: "near", miss: "miss" } as const;

  let board;
  if (category === "sprint_top3" || category === "quali_top5" || category === "race_top5") {
    const size = TOP_LIST_SIZE[category as TopListCategory];
    const columns = both.map(({ info, pick, lines }): BoardSide => ({
      ...info,
      cells:
        pick && "driverIds" in pick
          ? pick.driverIds.map((id, i) => {
              const line = lines.find((l) => l.item === `p${i + 1}`);
              const outcome = line && line.outcome in outcomeOf ? outcomeOf[line.outcome as keyof typeof outcomeOf] : undefined;
              return { driver: drivers.get(id), team: teamOf(season, weekend, id), photo: photoOf(id), outcome, points: outcome ? line?.points : undefined };
            })
          : null,
    })) as [BoardSide, BoardSide];
    board = <RevealBoard key={seenKey} title={CATEGORY_LABEL[category]} size={size} sides={columns} {...common} />;
  } else {
    const columns = both.map(({ info, pick, lines }): CallSide => {
      let call: Call | null = null;
      if (pick?.category === "bold") call = { type: "text", text: pick.text };
      else if (pick && "target" in pick) {
        const { target } = pick;
        if (target.type === "other") call = { type: "text", text: target.text };
        else if (target.type === "team") {
          const team = constructors.get(target.constructorId);
          const photos = weekend.entries.filter((e) => e.constructorId === target.constructorId).slice(0, 2).map((e) => carPhoto("grid", e.constructorId, e.carNumber));
          if (team) call = { type: "team", team, photos };
        } else {
          const driver = drivers.get(target.driverId);
          if (driver) call = { type: "driver", driver, team: teamOf(season, weekend, target.driverId), photo: photoOf(driver.id) };
        }
      }
      const line = lines[0];
      const result =
        line?.outcome === "exact" ? `+${line.points}` : line?.outcome === "miss" ? "0 points" : weekend.results.race?.length ? "Not decided yet" : "";
      return { ...info, call, result };
    }) as [CallSide, CallSide];
    const voting = category !== "bold" && state.revealed && Boolean(weekend.results.race?.length);
    board = (
      <VerdictReveal
        key={seenKey}
        sides={columns}
        title={CATEGORY_LABEL[category]}
        {...common}
        verdict={
          voting
            ? {
                href: `/weekend/${weekend.round}/verdict`,
                label: weekend.verdicts.find((v) => v.category === category)?.status === "agreed" ? "See the vote" : "Vote on it",
              }
            : undefined
        }
      />
    );
  }

  return (
    <>
      <LiveRefresh waiting={!state.revealed} />
      {state.lockedBy.includes(me.id) && <ForgetDraft draft={draftKey(me.id, weekend.id, category)} />}
      {board}
    </>
  );
}
