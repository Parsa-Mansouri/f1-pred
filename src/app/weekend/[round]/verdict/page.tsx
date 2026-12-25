import type { Metadata } from "next";
import Link from "next/link";
import { lowerFirst } from "@/components/home/model";
import { calledOff } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { carsFor, changeWords, teamCars, teamTotals } from "@/components/verdict/facts";
import { PointsTable } from "@/components/verdict/PointsTable";
import { RuleButtons } from "@/components/verdict/RuleButtons";
import { ScoreBand } from "@/components/verdict/ScoreBand";
import { Settled } from "@/components/verdict/Settled";
import { VoteButton, Voting, type Pending } from "@/components/verdict/Voting";
import { targetName } from "@/components/verdict/words";
import { getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { PickTarget, Player, RuledCategory, VerdictCategory, VoteTarget } from "@/lib/types";
import { isWaiting, sides, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Verdict" };

const LINK = "inline-flex min-h-11 items-center text-sm font-bold underline";

/** One fact as a number with its label under it. */
const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex min-w-0 flex-col-reverse justify-end">
    <dt className="text-xs lg:text-base">{label}</dt>
    <dd className="display text-3xl @md:text-5xl">{value}</dd>
  </div>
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
        <section aria-labelledby="points" className="gutter max-w-5xl pt-8 pb-10">
          <h2 id="points" className="display pb-4 text-4xl lg:text-6xl">Points</h2>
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

  const place = (n: number | null | undefined) => (n ? `P${n}` : "None");

  /** One player's call: who they named, as big as it fits, then the numbers behind it. */
  const side = (player: Player, category: VerdictCategory, target: PickTarget | null, revealed: boolean) => {
    const driver = target?.type === "driver" ? season.drivers.find((d) => d.id === target.driverId) : undefined;
    const car = driver && cars.find((c) => c.driver.id === driver.id);
    const pair = target?.type === "team" ? teamCars(cars, target.constructorId) : [];
    const points = score.players[player.id].lines.find((l) => l.category === category)?.points ?? 0;
    const query = target?.type === "driver" ? `driver=${target.driverId}` : target?.type === "team" ? `team=${target.constructorId}&tab=teams` : null;
    return (
      <div
        key={player.id}
        className={cx("@container flex min-w-0 flex-col p-3 lg:p-6", player.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}
      >
        <p className="flex h-8 items-center justify-between gap-2 font-bold lg:h-12 lg:text-2xl">
          <span className="min-w-0 truncate">{player.name}</span>
          {points > 0 && <span className="display text-3xl lg:text-5xl">+{points}</span>}
        </p>
        <p className="min-h-9 pt-4 text-sm lg:min-h-15 lg:pt-8 lg:text-xl">{driver?.firstName ?? (target?.type === "team" ? "Both cars" : "")}</p>
        <p className={cx("display wrap-break-word", target?.type === "other" ? "text-2xl @md:text-4xl" : "text-[length:clamp(1.75rem,17cqw,6rem)]")}>
          {driver ? driver.lastName : target ? name(target) : revealed ? "No pick" : "Hidden"}
        </p>
        {car ? (
          <>
            <dl className="mt-auto grid grid-cols-3 gap-1 pt-5 lg:pt-8">
              <Fact label="Quali" value={place(car.quali?.position)} />
              <Fact label="Grid" value={place(car.result?.grid)} />
              <Fact label="Finish" value={car.change.kind === "out" ? "Out" : place(car.result?.position)} />
            </dl>
            <p className="pt-3 font-bold lg:text-xl">{changeWords(car.change)}</p>
          </>
        ) : (
          <p className="mt-auto pt-5 font-semibold lg:text-xl">
            {pair.length > 0 ? teamTotals(pair).verdict : target?.type === "other" ? "Judged with the bold calls." : ""}
          </p>
        )}
        {query && (
          <Link href={`${base}/evidence?${query}`} className="inline-flex min-h-11 items-center self-start text-sm font-bold underline underline-offset-4 lg:text-base">
            See the evidence
          </Link>
        )}
      </div>
    );
  };

  const votes = (byPlayer: Record<string, VoteTarget>) => (
    <dl className="grid grid-cols-2 gap-4">
      {players.map((p) => (
        <div key={p.id} className={cx("min-w-0 border-l-8 pl-3", p.slot === 1 ? "border-cobalt" : "border-marigold")}>
          <dt className="text-sm text-white/80 lg:text-base">{p.name} said</dt>
          <dd className="display text-2xl wrap-break-word lg:text-4xl">{byPlayer[p.id] ? name(byPlayer[p.id]) : "No vote"}</dd>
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
      <section key={category} aria-labelledby={`verdict-${category}`} className="grid min-w-0 xl:row-span-3 xl:grid-rows-subgrid xl:gap-0">
        <h2
          id={`verdict-${category}`}
          tabIndex={-1}
          className={cx("display px-3 pt-4 pb-3 text-5xl text-white shadow-none! outline-none! lg:px-6 lg:pt-6 lg:pb-5 lg:text-7xl", category === "flop" ? "bg-flop" : "bg-surprise")}
        >
          {CATEGORY_LABEL[category]}
        </h2>

        <div className="grid grid-cols-2">
          {players.map((p) => {
            const pick = state.picks[p.id];
            return side(p, category, pick?.category === category ? pick.target : null, state.revealed);
          })}
        </div>

        <div className="flex flex-col gap-4 bg-ink p-3 text-white lg:p-6">
          {state.voided && <p className="lg:text-xl">The race was cancelled, so nobody scores.</p>}

          {agreed && (
            <div className="wrap-break-word">
              <p className="text-white/80 lg:text-xl">You both said</p>
              <p className="display text-5xl lg:text-7xl">{name(agreed)}</p>
            </div>
          )}

          {open && (
            <>
              <p className="display text-3xl lg:text-5xl">
                {voted ? `Waiting for ${them.name}` : split ? "You two don't agree" : "Who was it really?"}
              </p>
              {split && votes(split.votes)}
              {voted && current ? (
                <p role="status">Your vote is in: <strong>{name(current.votes[me.id])}</strong>.</p>
              ) : (
                <div className="mt-auto flex flex-col gap-3 lg:flex-row lg:items-center">
                  <div className="lg:order-last lg:flex-1">
                    <p role="status">{theyVoted ? `${them.name} has voted.` : `${them.name} hasn't voted yet.`}</p>
                  </div>
                  <div className="lg:w-64"><VoteButton category={category} again={Boolean(split)} /></div>
                </div>
              )}
            </>
          )}
          {!open && !agreed && !state.voided && <p>Voting hasn&apos;t opened yet.</p>}

          {history.map((r) => (
            <div key={r.round} className="border-t border-white/25 pt-3">
              <p className="pb-2 text-sm text-white/80">Round {r.round}</p>
              {votes(r.votes)}
            </div>
          ))}
        </div>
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
        {!settled && (
          <ScoreBand players={players} scores={score.players}>
            <p className="display text-3xl text-balance lg:text-5xl">
              {a === b ? "Level" : `${(a > b ? left : right).name} leads by ${Math.abs(a - b)}`}
            </p>
            <p className="pt-1 text-sm text-white/80 lg:text-lg">{weekend.name}, with calls still to settle</p>
          </ScoreBand>
        )}
        <div className="grid gap-8 pt-6 lg:gutter xl:grid-cols-2 xl:gap-x-8 xl:gap-y-0 lg:pt-10">{sections}</div>

        <div className="gutter grid gap-10 pt-8 pb-10 lg:grid-cols-2 lg:gap-12 lg:pt-14 lg:pb-16">
          <section aria-labelledby="rulings" className="min-w-0">
            <h2 id="rulings" className="display pb-4 text-4xl lg:pb-6 lg:text-6xl">Bold calls</h2>
            {calls.length === 0 ? (
              <p className="text-ink-soft lg:text-lg">Nobody made a call that needs judging this weekend.</p>
            ) : (
              <ul className="flex flex-col gap-3 lg:gap-4">
                {calls.map((call) => (
                  <li key={`${call.category}-${call.predictor.id}`} className="bg-white">
                    <div className={cx("p-3 lg:p-6", call.predictor.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink")}>
                      <p className="flex items-baseline justify-between gap-3 lg:text-lg">
                        <span className="min-w-0 truncate font-bold">{call.predictor.name}</span>
                        {call.category !== "bold" && <span className="shrink-0">{CATEGORY_LABEL[call.category]}</span>}
                      </p>
                      <p className="display pt-2 text-3xl leading-none text-balance wrap-break-word lg:text-5xl">{call.text}</p>
                    </div>
                    <div className="p-3 lg:px-6 lg:py-4">
                      {call.predictor.id === me.id ? (
                        <p role="status" className="font-semibold lg:text-lg">
                          {call.cameTrue === null
                            ? `Waiting for ${them.name} to judge this.`
                            : `${them.name} says it ${call.cameTrue ? "came true" : "didn't come true"}.`}
                        </p>
                      ) : (
                        <>
                          <p className="font-semibold lg:text-lg">Did it come true?</p>
                          <RuleButtons
                            weekendId={weekend.id}
                            category={call.category}
                            cameTrue={call.cameTrue}
                            label={`Did ${call.predictor.name}'s call come true?`}
                          />
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="points" className="min-w-0">
            <h2 id="points" className="display pb-4 text-4xl lg:pb-6 lg:text-6xl">Points</h2>
            <PointsTable players={players} scores={score.players} hasSprint={weekend.hasSprint} />
            {(score.provisional || changed) && (
              <p className="pt-3 text-sm text-ink-soft lg:text-base">
                {changed ? "A result changed after a penalty, and these points include it." : "Provisional until every call is judged and results are rechecked."}
              </p>
            )}
          </section>
        </div>
      </Voting>
    </>
  );
}
