import type { Metadata } from "next";
import Link from "next/link";
import { lowerFirst } from "@/components/home/model";
import { calledOff } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { carsFor, statLine, teamCars, teamTotals, type Car } from "@/components/verdict/facts";
import { PointsTable } from "@/components/verdict/PointsTable";
import { RuleButtons } from "@/components/verdict/RuleButtons";
import { Settled } from "@/components/verdict/Settled";
import { VoteButton, Voting, type Pending } from "@/components/verdict/Voting";
import { targetName } from "@/components/verdict/words";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { PickTarget, Player, RuledCategory, VerdictCategory, VoteTarget } from "@/lib/types";
import { isWaiting, sides, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Verdict" };

const LINK = "inline-flex min-h-11 items-center text-sm font-bold underline";

/** A player's colour as a small fill behind their name. */
const Name = ({ player }: { player: Player }) => (
  <span
    className={cx(
      "rounded-plate inline-block max-w-full truncate px-1.5 text-sm font-bold",
      player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink",
    )}
  >
    {player.name}
  </span>
);

export default async function VerdictPage({ params }: PageProps<"/weekend/[round]/verdict">) {
  const { season, weekend } = await getWeekend((await params).round);
  const scores = await getScores();
  const { me, them, left, right } = sides(season);
  const players = [left, right];
  const base = `/weekend/${weekend.round}`;
  const score = scores.weekends.find((s) => s.weekendId === weekend.id);
  const raceIn = Boolean(weekend.results.race?.length);
  const cancelled = calledOff(weekend);
  const race = weekend.sessions.find((s) => s.kind === "race");
  const changed = weekend.sessions.some((s) => s.resultsChangedAt);
  const badge = cancelled ? (
    <Badge kind="cancelled" />
  ) : changed ? (
    <Badge kind="changed">Changed</Badge>
  ) : raceIn && race?.resultsState !== "final" ? (
    <Badge kind="provisional" />
  ) : undefined;
  const header = <PageHeader title="Verdict" backHref={base} backLabel={`Back to ${weekend.name}`} aside={badge} />;

  const [a, b] = players.map((p) => score?.players[p.id].total ?? 0);
  const outcome =
    a === b ? `Round ${weekend.round} is a draw` : `${(a > b ? left : right).name} takes round ${weekend.round}`;

  // No race means nothing to judge, but the other sessions still score.
  if (!raceIn && race?.cancelled && !cancelled && score) {
    const counted = weekend.hasSprint ? "Only qualifying and the sprint count." : "Only qualifying counts.";
    return (
      <>
        <LiveRefresh waiting={isWaiting(season, weekend)} />
        {header}
        {weekendDone(weekend) ? (
          <Settled
            title={outcome}
            players={players}
            scores={score.players}
            note={`The race was cancelled. ${counted}${score.provisional ? " Points can still change after the next-day recheck." : ""}`}
          />
        ) : (
          <EmptyState title="The race was cancelled">There&apos;s nothing to judge. {counted}</EmptyState>
        )}
        <section aria-labelledby="points" className="px-4 pt-5 pb-6">
          <h2 id="points" className="display py-2 text-3xl">Points</h2>
          <PointsTable players={players} scores={score.players} hasSprint={weekend.hasSprint} />
        </section>
      </>
    );
  }

  if (!raceIn || cancelled || !score) {
    return (
      <>
        <LiveRefresh waiting={isWaiting(season, weekend)} />
        {header}
        <EmptyState
          title={cancelled ? "This weekend was cancelled" : "Results aren't in yet"}
          action={<Link href={base} className={LINK}>Back to the weekend</Link>}
        >
          {cancelled ? "There's nothing to judge and nobody scores." : "Voting opens once the race results arrive."}
        </EmptyState>
      </>
    );
  }

  const cars = carsFor(season, weekend, "race");
  const name = (target: PickTarget | VoteTarget) => targetName(target, season.drivers, season.constructors);
  const stateOf = (category: RuledCategory) => weekend.categories.find((s) => s.category === category);
  const rulingOf = (category: RuledCategory, predictorId: string) =>
    weekend.rulings.find((r) => r.category === category && r.predictorId === predictorId)?.cameTrue ?? null;

  const stats = (target: PickTarget) => {
    const link = (query: string) => (
      <Link href={`${base}/evidence?${query}`} className={LINK}>
        See the evidence
      </Link>
    );
    if (target.type === "driver") {
      const car = cars.find((c) => c.driver.id === target.driverId);
      return (
        <>
          <p className="text-sm text-ink-soft">{car ? statLine(car) : "Not published"}</p>
          {link(`driver=${target.driverId}`)}
        </>
      );
    }
    if (target.type === "team") {
      const pair: Car[] = teamCars(cars, target.constructorId);
      return (
        <>
          <p className="text-sm text-ink-soft">{teamTotals(pair).verdict}</p>
          {link(`team=${target.constructorId}&tab=teams`)}
        </>
      );
    }
    return <p className="text-sm text-ink-soft">An Other call, judged below.</p>;
  };

  const votes = (byPlayer: Record<string, VoteTarget>) => (
    <dl className="grid grid-cols-2 gap-1">
      {players.map((p) => (
        <div key={p.id} className="min-w-0 bg-white p-2 shadow-[inset_0_0_0_1px_var(--color-edge)]">
          <dt><Name player={p} /></dt>
          <dd className="display pt-1 text-2xl wrap-break-word">{byPlayer[p.id] ? name(byPlayer[p.id]) : "No vote"}</dd>
        </div>
      ))}
    </dl>
  );

  const pending: Pending[] = [];
  let waitingOnThem = false;

  const sections = (["flop", "surprise"] as VerdictCategory[]).map((category) => {
    const state = stateOf(category);
    const verdict = weekend.verdicts.find((v) => v.category === category);
    if (!state) return null;
    const current = verdict?.rounds.find((r) => r.round === verdict.round);
    const voted = current?.votedBy.includes(me.id) ?? false;
    const theyVoted = current?.votedBy.includes(them.id) ?? false;
    const earlier = (verdict?.rounds ?? [])
      .filter((r) => r.round !== verdict?.round && r.votedBy.length === 2)
      .sort((a, b) => b.round - a.round);
    const split = verdict?.status === "voting" ? earlier[0] : undefined;
    const open = verdict?.status === "voting" && !state.voided;
    if (open && !voted) pending.push({ category, again: Boolean(split) });
    if (open && voted) waitingOnThem = true;
    const agreed = verdict?.status === "agreed" ? verdict.agreed : null;
    const settledRound = agreed ? verdict?.rounds.find((r) => r.round === verdict.round) : undefined;
    const history = (split ? earlier.slice(1) : earlier).filter((r) => r.round !== settledRound?.round);

    return (
      <section key={category} aria-labelledby={`verdict-${category}`} className="px-4 pt-5">
        <div className={cx("h-1.5", category === "flop" ? "bg-flop" : "bg-surprise")} />
        <h2 id={`verdict-${category}`} tabIndex={-1} className="display py-2 text-3xl shadow-none! outline-none!">
          {CATEGORY_LABEL[category]}
        </h2>

        {state.voided ? (
          <p className="text-ink-soft">The race was cancelled, so nobody scores.</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2 pb-3">
              {players.map((p) => {
                const pick = state.picks[p.id];
                const target = pick?.category === category ? pick.target : null;
                return (
                  <li key={p.id} className="min-w-0 wrap-break-word">
                    <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                      <Name player={p} />
                      <span className="text-sm text-ink-soft">picked</span>
                      <span className="min-w-0 font-bold">
                        {target ? name(target) : !state.revealed ? "Hidden until the reveal" : "nothing"}
                      </span>
                    </p>
                    {target && stats(target)}
                  </li>
                );
              })}
            </ul>

            {agreed && (
              <div className="bg-ink p-3 text-white wrap-break-word">
                <p className="text-sm">You both said</p>
                <p className="display text-4xl">{name(agreed)}</p>
                <p className="pt-1 text-sm">
                  {players
                    .map((p) => {
                      const pick = state.picks[p.id];
                      // An Other pick scores from its ruling, whatever the vote says.
                      if (!pick || !("target" in pick) || pick.target.type === "other") return null;
                      const points = score.players[p.id].lines.find((l) => l.category === category)?.points ?? 0;
                      return points > 0 ? `${p.name} scores ${points}.` : null;
                    })
                    .filter(Boolean)
                    .join(" ") || "Nobody scores from this vote."}
                </p>
              </div>
            )}

            {split && (
              <div className="pb-2">
                <p className="pb-1 font-bold">Split vote in round {split.round}. Talk it out.</p>
                {votes(split.votes)}
              </div>
            )}

            {open && (
              <div className="pt-1">
                {voted && current ? (
                  <p role="status" className="bg-white p-3 text-sm shadow-[inset_0_0_0_1px_var(--color-edge)]">
                    Your vote: <strong>{name(current.votes[me.id])}</strong>. Waiting for {them.name}.
                  </p>
                ) : (
                  <>
                    <p role="status" className="min-h-6 pb-1 text-sm font-semibold">
                      {theyVoted ? `${them.name} has voted.` : `${them.name} hasn't voted yet.`}
                    </p>
                    <VoteButton category={category} again={Boolean(split)} />
                  </>
                )}
              </div>
            )}

            {history.length > 0 && (
              <div className="flex flex-col gap-2 pt-3">
                {history.map((r) => (
                  <div key={r.round}>
                    <p className="pb-1 text-sm text-ink-soft">Round {r.round}</p>
                    {votes(r.votes)}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    );
  });

  // Bold calls and Other picks: each player judges the other's.
  const calls = (["flop", "surprise", "bold"] as RuledCategory[]).flatMap((category) => {
    const state = stateOf(category);
    if (!state?.revealed || state.voided) return [];
    return players.flatMap((predictor) => {
      const pick = state.picks[predictor.id];
      const text =
        pick?.category === "bold" ? pick.text : pick && "target" in pick && pick.target.type === "other" ? pick.target.text : null;
      return text ? [{ category, predictor, text, cameTrue: rulingOf(category, predictor.id) }] : [];
    });
  });
  const toJudge = calls.find((c) => c.predictor.id === them.id && c.cameTrue === null);
  const owedToMe = calls.some((c) => c.predictor.id === me.id && c.cameTrue === null);

  const agreedAll = (["flop", "surprise"] as VerdictCategory[]).every(
    (c) => stateOf(c)?.voided || weekend.verdicts.find((v) => v.category === c)?.status === "agreed",
  );
  const settled =
    agreedAll && Object.values(score.players).every((p) => p.lines.every((l) => l.outcome !== "pending"));

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend) || waitingOnThem || owedToMe} />
      {header}
      <Voting
        weekendId={weekend.id}
        player={me.slot}
        drivers={season.drivers}
        teams={season.constructors}
        entries={weekend.entries}
        cars={cars}
        pending={pending}
        owed={toJudge ? { category: toJudge.category, label: `Judge ${them.name}'s ${lowerFirst(CATEGORY_LABEL[toJudge.category])}` } : null}
        settled={settled ? outcome : null}
      >
        {settled && <Settled title={outcome} players={players} scores={score.players} note={
              score.provisional
                ? "Everything is judged. Points can still change after the next-day recheck."
                : "Everything is judged. This one is in the books."
            } />}
        {sections}

        <section aria-labelledby="rulings" className="px-4 pt-7">
          <h2 id="rulings" className="display py-2 text-3xl">Rulings</h2>
          {calls.length === 0 ? (
            <p className="text-ink-soft">No Bold or Other calls to judge this weekend.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {calls.map((call) => (
                <li key={`${call.category}-${call.predictor.id}`} className="bg-white p-3 shadow-[inset_0_0_0_1px_var(--color-edge)]">
                  <p className="flex items-center justify-between gap-2">
                    <Name player={call.predictor} />
                    <span className="shrink-0 text-sm text-ink-soft">
                      {call.category === "bold" ? CATEGORY_LABEL.bold : `${CATEGORY_LABEL[call.category]}, Other`}
                    </span>
                  </p>
                  <p className="pt-1 font-semibold wrap-break-word">{call.text}</p>
                  {call.predictor.id === me.id ? (
                    <p role="status" className="pt-1 text-sm text-ink-soft">
                      {call.cameTrue === null
                        ? `Waiting for ${them.name} to judge this.`
                        : `${them.name} says it ${call.cameTrue ? "came true" : "didn't come true"}.`}
                    </p>
                  ) : (
                    <RuleButtons
                      weekendId={weekend.id}
                      category={call.category}
                      cameTrue={call.cameTrue}
                      label={`Did ${call.predictor.name}'s call come true?`}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="points" className="px-4 pt-7 pb-6">
          <h2 id="points" className="display py-2 text-3xl">Points</h2>
          {(score.provisional || changed) && (
            <p className="pb-2 text-sm text-ink-soft">
              {changed ? "A result changed after a penalty, and these points include it." : "Provisional until every call is judged and results are rechecked."}
            </p>
          )}
          <PointsTable players={players} scores={score.players} hasSprint={weekend.hasSprint} />
        </section>
      </Voting>
    </>
  );
}
