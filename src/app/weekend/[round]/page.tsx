import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LocalDate } from "@/components/home/LocalDate";
import { lowerFirst, raceStart } from "@/components/home/model";
import { placeFor } from "@/components/scene/places";
import { Band } from "@/components/season/Band";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Badge } from "@/components/ui/Badge";
import { BottomBar } from "@/components/ui/BottomBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { DoubleToggle } from "@/components/weekend/DoubleToggle";
import { Actions, LockMeters, Score, type WeekendAction } from "@/components/weekend/Hero";
import { Podium, RaceBoard, StartingGrid, type Named, type Pick } from "@/components/weekend/Sessions";
import { Track } from "@/components/weekend/Track";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { CATEGORY_SESSION, type Category, type CategoryState, type RuledCategory, type SessionKind } from "@/lib/types";
import { driverMap, isOpen, isWaiting, sides, teamOf, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Weekend" };

export default async function WeekendPage({ params }: PageProps<"/weekend/[round]">) {
  const { season, weekend } = await getWeekend((await params).round);
  const scores = await getScores();
  const { me, them, left, right } = sides(season);
  const players = [left, right];
  const base = `/weekend/${weekend.round}`;
  const score = scores.weekends.find((s) => s.weekendId === weekend.id);
  const raceIn = Boolean(weekend.results.race?.length);
  const done = weekendDone(weekend);
  const calledOff = weekend.cancelled ? [] : weekend.sessions.filter((s) => s.cancelled);

  const states = weekendCategories(weekend.hasSprint)
    .map((c) => weekend.categories.find((s) => s.category === c))
    .filter((s): s is CategoryState => Boolean(s));
  const live = states.filter((s) => !s.voided);
  const open = live.filter((s) => isOpen(s, season.serverNow));
  const next = open.toSorted((a, b) => Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt))[0];
  const todo = open.find((s) => !s.lockedBy.includes(me.id));
  const firstDeadline = Math.min(...live.map((s) => Date.parse(s.deadlineAt)));
  const doubled = weekend.doubledBy.includes(me.id);
  const otherDouble = season.weekends.find((w) => w.id !== weekend.id && !w.cancelled && w.doubledBy.includes(me.id));
  // The database refuses once you have played anything there, a single P-What roll included.
  const played = (s: CategoryState) => s.lockedBy.includes(me.id) || Boolean(s.picks[me.id]);
  const untouched = !live.some(played);
  const spent = Boolean(otherDouble?.categories.some((s) => !s.voided && (played(s) || !isOpen(s, season.serverNow))));
  const canDouble = !weekend.cancelled && untouched && Date.parse(season.serverNow) < firstDeadline;

  const href = (category: Category) => (category === "pwhat" ? `${base}/p-what` : `${base}/pick/${category}`);

  /* ---------- What is waiting on this player ---------- */

  const vote = weekend.verdicts.find(
    (v) => v.status === "voting" && !v.rounds.some((r) => r.round === v.round && r.votedBy.includes(me.id)),
  );
  const toRule = (["flop", "surprise", "bold"] as RuledCategory[]).find((category) => {
    const state = weekend.categories.find((s) => s.category === category);
    const pick = state?.revealed && !state.voided ? state.picks[them.id] : undefined;
    const needs = pick?.category === "bold" || (pick && "target" in pick && pick.target.type === "other");
    return needs && !weekend.rulings.some((r) => r.category === category && r.predictorId === them.id && r.ruledBy === me.id);
  });
  const owed = vote
    ? `Your vote on the ${lowerFirst(CATEGORY_LABEL[vote.category])} is waiting.`
    : toRule
      ? `${them.name}'s ${lowerFirst(CATEGORY_LABEL[toRule])} is waiting for your call.`
      : null;

  const actions: WeekendAction[] = raceIn
    ? [
        { href: `${base}/evidence`, label: "See the evidence" },
        { href: `${base}/verdict`, label: owed ? "Give your verdict" : "See the verdict", primary: true },
      ]
    : done && !weekend.cancelled
      ? [{ href: `${base}/evidence`, label: "See the evidence", primary: true }]
      : todo
        ? [{ href: href(todo.category), label: todo.category === "pwhat" ? "Play P-What" : `Pick ${lowerFirst(CATEGORY_LABEL[todo.category])}`, primary: true }]
        : [];
  const allSet = !done && !raceIn && !todo && open.length > 0;

  /* ---------- Points ---------- */

  const linesFor = (playerId: string, category: Category) => score?.players[playerId]?.lines.filter((l) => l.category === category) ?? [];
  const scoredPoints = (playerId: string, category: Category) => {
    const lines = linesFor(playerId, category);
    return lines.length > 0 && lines.every((l) => l.outcome !== "pending") ? lines.reduce((sum, l) => sum + l.points, 0) : null;
  };
  const anyScored = players.some((p) => (score?.players[p.id]?.total ?? 0) > 0);
  const [a, b] = players.map((p) => score?.players[p.id]?.total ?? 0);
  const ahead = a === b ? "Level on points." : `${(a > b ? left : right).name} by ${Math.abs(a - b)}.`;

  /* ---------- The session sections ---------- */

  const drivers = driverMap(season);
  const named = (driverId: string | null | undefined): Named | null => {
    const driver = driverId ? drivers.get(driverId) : undefined;
    return driver ? { name: driver.lastName, colour: teamOf(season, weekend, driver.id)?.colour } : null;
  };
  const stateOf = (category: Category) => states.find((s) => s.category === category);

  const toPick = (s: CategoryState): Pick => ({
    category: s.category,
    href: href(s.category),
    voided: s.voided,
    marks: players.map((player) => ({
      player,
      locked: s.lockedBy.includes(player.id),
      points: scoredPoints(player.id, s.category),
      closed: Boolean(s.closedAt),
    })),
    cta: s.voided ? "Open" : s.revealed ? "See both picks" : !isOpen(s, season.serverNow) ? "Open" : s.lockedBy.includes(me.id) ? "See your pick" : s.category === "pwhat" ? "Play it" : "Make your pick",
  });

  // The result once there is one, otherwise only what this player picked. Never the other player's.
  const list = (s: CategoryState, kind: SessionKind, size: number) => {
    const result = weekend.results[kind];
    const mine = s.picks[me.id];
    const ids = result?.length
      ? result.filter((r) => r.position !== null).toSorted((x, y) => x.position! - y.position!).map((r) => r.driverId)
      : mine && "driverIds" in mine ? mine.driverIds : [];
    return {
      pick: toPick(s),
      caption: result?.length ? "How it finished" : ids.length ? "Your pick" : "Your pick goes here",
      slots: Array.from({ length: size }, (_, i) => named(ids[i])),
    };
  };

  const call = (s: CategoryState, category: "flop" | "surprise") => {
    const agreed = weekend.verdicts.find((v) => v.category === category)?.agreed;
    const mine = s.picks[me.id];
    const target = agreed ?? (mine && "target" in mine ? mine.target : null);
    const who: Named | null = !target
      ? null
      : target.type === "driver"
        ? named(target.driverId)
        : target.type === "team"
          ? (season.constructors.find((c) => c.id === target.constructorId) ?? null)
          : { name: target.type === "other" ? target.text : "Nobody" };
    return { pick: toPick(s), caption: agreed ? "You both agreed on" : "Your pick", who };
  };

  const race = () => {
    const [top, pwhat, flop, surprise, bold] = (["race_top5", "pwhat", "flop", "surprise", "bold"] as Category[]).map(stateOf);
    if (!top || !pwhat || !flop || !surprise || !bold) return null;
    const rolls = pwhat.picks[me.id];
    const words = bold.picks[me.id];
    return (
      <RaceBoard
        top={list(top, "race", 5)}
        pwhat={{ pick: toPick(pwhat), positions: [0, 1, 2].map((i) => (rolls?.category === "pwhat" ? (rolls.rolls[i]?.position ?? null) : null)) }}
        flop={call(flop, "flop")}
        surprise={call(surprise, "surprise")}
        bold={{ pick: toPick(bold), caption: "Your call", text: words?.category === "bold" ? words.text : null }}
      />
    );
  };

  const bands = (["sprint", "qualifying", "race"] as SessionKind[]).flatMap((kind) => {
    const group = states.filter((s) => CATEGORY_SESSION[s.category] === kind);
    if (!group.length) return [];
    const session = weekend.sessions.find((s) => s.kind === kind);
    const sums = players.map((p) => group.reduce((sum, s) => sum + (scoredPoints(p.id, s.category) ?? 0), 0));
    const scored = group.some((s) => players.some((p) => scoredPoints(p.id, s.category) !== null));
    let answer: ReactNode;
    if (group.every((s) => s.voided)) answer = "Cancelled. Its picks score nothing.";
    else if (scored) answer = `${left.name} ${sums[0]}, ${right.name} ${sums[1]}${weekend.doubledBy.length ? ", before double points" : ""}.`;
    else if (group.some((s) => isOpen(s, season.serverNow))) answer = <>Locks <LocalDate date={group[0].deadlineAt} format="time" />.</>;
    else answer = session?.resultsState === "needs_attention" ? "Locked. The results need a check." : "Locked. Waiting for results.";

    const only = group[0];
    const body = kind === "race" ? race() : kind === "sprint" ? <Podium {...list(only, "sprint", 3)} /> : <StartingGrid {...list(only, "qualifying", 5)} />;
    return [{ kind, answer, body }];
  });

  const start = raceStart(weekend);
  const nextLabel = next && SESSION_LABEL[CATEGORY_SESSION[next.category]];

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend)} />
      <PageHeader
        title={weekend.name}
        detail={
          <>
            Round {weekend.round}, {placeFor(weekend.location).name}
            {start && <>. Race <LocalDate date={start} /></>}
            {(weekend.cancelled || (score?.provisional && done)) && (
              <span className="ml-2 inline-block align-middle"><Badge kind={weekend.cancelled ? "cancelled" : "provisional"} /></span>
            )}
          </>
        }
        backHref="/"
        backLabel="Back to the season"
      />

      <div className="grid gap-6 px-5 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-16 lg:px-8 lg:pb-16">
        <Track location={weekend.location} className="h-28 w-full text-chalk max-lg:[@media(min-height:700px)]:h-40 lg:order-2 lg:h-[min(56svh,44rem)]" />

        <div className="flex min-w-0 flex-col gap-6 lg:gap-9">
          {weekend.cancelled ? (
            <p className="big text-3xl lg:text-5xl">This weekend was cancelled. Nobody scores.</p>
          ) : done || raceIn ? (
            <Score players={players} scores={score?.players} doubledBy={weekend.doubledBy} verdict={ahead} />
          ) : next ? (
            <div>
              <p className="text-chalk-soft lg:text-xl">{nextLabel} locks in</p>
              <LockCountdown
                key={next.deadlineAt}
                target={next.deadlineAt}
                serverNow={season.serverNow}
                label={`${nextLabel} locks`}
                className="tabular mt-1 text-[2.5rem] sm:text-6xl lg:text-7xl min-[100rem]:text-8xl"
              />
              {allSet && <p className="mt-1 font-medium">You&apos;re all set.</p>}
            </div>
          ) : (
            <p className="big text-3xl lg:text-5xl">Everything is locked. Waiting for results.</p>
          )}

          {owed && <p className="text-lg font-medium">{owed}</p>}
          {calledOff.map((s) => (
            <p key={s.kind} className="font-medium">{SESSION_LABEL[s.kind]} cancelled. Its picks score nothing.</p>
          ))}

          {!done && !raceIn && (
            <LockMeters
              players={players}
              locks={live.map((s) => s.lockedBy)}
              doubledBy={weekend.doubledBy}
              points={anyScored ? { [left.id]: a, [right.id]: b } : undefined}
            />
          )}

          {actions.length > 0 && <Actions actions={actions} className="flex-wrap max-lg:hidden" />}
        </div>
      </div>

      {bands.map(({ kind, answer, body }, i) => (
        // The race tiles are panels, so their band stays on the page colour.
        <Band key={kind} title={SESSION_LABEL[kind]} answer={answer} raised={kind !== "race" && i % 2 === 0}>
          {body}
        </Band>
      ))}

      {(canDouble || (doubled && untouched && open.length === live.length)) && (
        <div className="bg-lift">
          <DoubleToggle weekendId={weekend.id} active={doubled} elsewhere={otherDouble?.name ?? null} spent={spent} />
        </div>
      )}

      {actions.length > 0 && (
        <div className="contents lg:hidden">
          <BottomBar>
            <Actions actions={actions} className="*:flex-1" />
          </BottomBar>
        </div>
      )}
    </>
  );
}
