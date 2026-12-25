import type { Metadata, Route } from "next";
import { LocalDate } from "@/components/home/LocalDate";
import { lowerFirst, nextTodo, raceStart } from "@/components/home/model";
import { placeFor } from "@/components/scene/places";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { LockCountdown } from "@/components/shell/LockCountdown";
import { Badge } from "@/components/ui/Badge";
import { BottomBar } from "@/components/ui/BottomBar";
import { TopBar } from "@/components/ui/PageHeader";
import { DoubleToggle } from "@/components/weekend/DoubleToggle";
import { Actions, Score, type WeekendAction } from "@/components/weekend/Hero";
import { PickTiles, type Named, type Pick } from "@/components/weekend/Sessions";
import { owedVerdict } from "@/components/weekend/owed";
import { Track } from "@/components/weekend/Track";
import { getScores, getWeekend } from "@/lib/data/season";
import { TOP_LIST_SIZE } from "@/lib/scoring/score";
import { CATEGORY_LABEL, SESSION_LABEL, weekendCategories } from "@/lib/labels";
import { CATEGORY_SESSION, type Category, type CategoryState } from "@/lib/types";
import { driverMap, isOpen, isWaiting, sides, teamOf, weekendDone } from "@/lib/view";

/** How many drivers a top list holds. */
const TOP_LIST_SIZE_OF: Partial<Record<Category, number>> = TOP_LIST_SIZE;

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
  const todo = nextTodo(season, weekend);
  // Count down to what this player has still to do, and only then to whatever locks next.
  const counting = todo ?? next;
  const firstDeadline = Math.min(...live.map((s) => Date.parse(s.deadlineAt)));
  const doubled = weekend.doubledBy.includes(me.id);
  const otherDouble = season.weekends.find((w) => w.id !== weekend.id && !w.cancelled && w.doubledBy.includes(me.id));
  // The database refuses once you have played anything there, a single P-What roll included.
  const played = (s: CategoryState) => s.lockedBy.includes(me.id) || Boolean(s.picks[me.id]);
  const untouched = !live.some(played);
  const spent = Boolean(otherDouble?.categories.some((s) => !s.voided && (played(s) || !isOpen(s, season.serverNow))));
  const canDouble = !weekend.cancelled && untouched && Date.parse(season.serverNow) < firstDeadline;

  const href = (category: Category): Route => (category === "pwhat" ? `${base}/p-what` : `${base}/pick/${category}`) as Route;

  /* ---------- What is waiting on this player ---------- */

  const { vote, toRule } = owedVerdict(season, weekend);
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
  const [a, b] = players.map((p) => score?.players[p.id]?.total ?? 0);
  const ahead = a === b ? "Level on points." : `${(a > b ? left : right).name} by ${Math.abs(a - b)}.`;

  /* ---------- The session sections ---------- */

  const drivers = driverMap(season);
  const named = (driverId: string | null | undefined): Named | null => {
    const driver = driverId ? drivers.get(driverId) : undefined;
    return driver ? { name: driver.lastName, colour: teamOf(season, weekend, driver.id)?.colour, cars: carsWhere("driverId", driver.id) } : null;
  };
  const carsWhere = (key: "driverId" | "constructorId", id: string) =>
    weekend.entries.filter((e) => e[key] === id).map((e) => ({ team: e.constructorId, number: e.carNumber }));
  const namedTeam = (constructorId: string): Named | null => {
    const team = season.constructors.find((c) => c.id === constructorId);
    return team ? { name: team.name, colour: team.colour, cars: carsWhere("constructorId", team.id) } : null;
  };
  // The result once there is one, otherwise only what this player picked. Never the other player's.
  const show = (s: CategoryState): Partial<Pick> & { mine?: boolean } => {
    const kind = CATEGORY_SESSION[s.category], mine = s.picks[me.id], some = (list: (Named | null)[]) => list.filter((x): x is Named => Boolean(x));
    if (s.category === "pwhat") {
      const rolls = mine?.category === "pwhat" ? mine.rolls.map((r) => (r ? `P${r.position}` : null)) : [];
      return rolls.some(Boolean) ? { positions: rolls, mine: true } : {};
    }
    if (s.category === "bold") return mine?.category === "bold" ? { words: mine.text, mine: true } : {};
    if (s.category === "flop" || s.category === "surprise") {
      const agreed = weekend.verdicts.find((v) => v.category === s.category)?.agreed, target = agreed ?? (mine && "target" in mine ? mine.target : null);
      if (!target) return {};
      if (target.type === "driver") return { cars: some([named(target.driverId)]), mine: !agreed };
      if (target.type === "team") return { cars: some([namedTeam(target.constructorId)]), mine: !agreed };
      return { words: target.type === "other" ? target.text : "Nobody", mine: !agreed };
    }
    const result = weekend.results[kind];
    const ids = result?.length
      ? result.filter((r) => r.position !== null).toSorted((x, y) => x.position! - y.position!).map((r) => r.driverId)
      : mine && "driverIds" in mine ? mine.driverIds : [];
    return { cars: some(ids.slice(0, TOP_LIST_SIZE_OF[s.category]).map(named)), mine: !result?.length };
  };
  const tiles = states.map((s): Pick => {
    const { mine, cars = [], words, positions } = show(s), filled = cars.length > 0 || Boolean(words) || Boolean(positions);
    return {
      category: s.category,
      href: href(s.category),
      voided: s.voided,
      now: s === todo,
      cars,
      words,
      positions,
      caption: isOpen(s, season.serverNow) ? <>Locks <LocalDate date={s.deadlineAt} format="time" /></> : filled ? (mine ? "Your pick" : s.category === "flop" || s.category === "surprise" ? "You both agreed" : "How it finished") : s.voided ? "Off" : "Closed",
      marks: players.map((player) => ({
        player,
        locked: s.lockedBy.includes(player.id),
        points: scoredPoints(player.id, s.category),
        closed: Boolean(s.closedAt),
        ran: Boolean(weekend.results[CATEGORY_SESSION[s.category]]?.length),
      })),
    };
  });
  const double = canDouble || (doubled && untouched && open.length === live.length);

  const needsCheck = weekend.sessions.some((s) => !s.cancelled && s.resultsState === "needs_attention");
  const start = raceStart(weekend);
  const nextLabel = counting && SESSION_LABEL[CATEGORY_SESSION[counting.category]];

  const todoLine = (
    <>
      {owed && <p className="text-lg font-medium">{owed}</p>}
      {calledOff.map((s) => (
        <p key={s.kind} className="font-medium">{SESSION_LABEL[s.kind]} cancelled. Its picks score nothing.</p>
      ))}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {actions.length > 0 && <Actions actions={actions} className="flex-wrap max-lg:hidden" />}
        {double && <DoubleToggle weekendId={weekend.id} active={doubled} elsewhere={otherDouble?.name ?? null} spent={spent} />}
        {doubled && !double && <p className="font-medium">Your points count twice here.</p>}
        {weekend.doubledBy.includes(them.id) && !(done || raceIn) && <p className="font-medium">{them.name}&apos;s points count twice here.</p>}
        {weekend.doubledBy.length > 0 && score && <p className="text-sm text-chalk-soft">The tiles show points before doubling.</p>}
      </div>
    </>
  );

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend)} />
      <div data-fits className="flex flex-1 flex-col lg:h-svh lg:min-h-[42rem] lg:flex-none lg:overflow-hidden">
        <header className="pt-[env(safe-area-inset-top)]">
          <TopBar backHref="/" backLabel="Back to the season" />
        </header>

        {/* The road: the circuit and what runs out next. */}
        <div className="asphalt flex flex-col px-5 pt-5 pb-6 lg:min-h-0 lg:flex-1 lg:px-8 lg:pt-[4svh] lg:pb-[3svh]">
          <div className="grid gap-x-16 gap-y-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-y-[3svh]">
            <div className="min-w-0">
              <h1 className="title text-[1.75rem] wrap-break-word lg:text-[clamp(2.25rem,3.3vw,5.25rem)]">{weekend.name}</h1>
              <p className="mt-1.5 text-chalk-soft lg:mt-3 lg:text-xl">
                Round {weekend.round}, <span className="whitespace-nowrap">{placeFor(weekend.location).name}</span>
                {start && <>. <span className="whitespace-nowrap">Race <LocalDate date={start} /></span></>}
                {(weekend.cancelled || (score?.provisional && done)) && (
                  <span className="ml-2 inline-block align-middle"><Badge kind={weekend.cancelled ? "cancelled" : "provisional"} /></span>
                )}
              </p>
            </div>

            <div className="relative min-w-0 px-2 py-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:px-6 lg:py-4">
              <Track road location={weekend.location} className="h-36 w-full max-lg:[@media(min-height:700px)]:h-56 lg:absolute lg:inset-x-6 lg:inset-y-4 lg:h-[calc(100%-2rem)] lg:w-[calc(100%-3rem)]" />
            </div>

            <div className="flex min-w-0 flex-col gap-4 lg:justify-center lg:gap-[3svh]">
              {weekend.cancelled ? (
                <p className="big text-3xl lg:text-5xl">This weekend was cancelled. Nobody scores.</p>
              ) : done || raceIn ? (
                <Score players={players} scores={score?.players} doubledBy={weekend.doubledBy} verdict={ahead}>{todoLine}</Score>
              ) : counting ? (
                <div>
                  <p className="text-chalk-soft lg:text-2xl">{nextLabel} locks in</p>
                  <LockCountdown
                    key={counting.deadlineAt}
                    target={counting.deadlineAt}
                    serverNow={season.serverNow}
                    label={`${nextLabel} locks`}
                    className="big tabular mt-1 text-[2.75rem] sm:text-6xl lg:text-[clamp(3rem,min(5vw,10svh),8rem)]"
                  />
                  {allSet && <p className="mt-1 font-medium lg:text-xl">You&apos;re all set.</p>}
                </div>
              ) : (
                <p className="big text-3xl lg:text-5xl">{states.length === 0 ? "Not open yet." : needsCheck ? "Locked. The results need a check." : "Everything is locked. Waiting for results."}</p>
              )}

              {!(done || raceIn) && todoLine}
            </div>
          </div>
        </div>
        {!weekend.cancelled && tiles.length > 0 && <PickTiles picks={tiles} />}
      </div>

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
