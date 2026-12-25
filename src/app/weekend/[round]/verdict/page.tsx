import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { lowerFirst } from "@/components/home/model";
import { placeFor } from "@/components/scene/places";
import { calledOff } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/PageHeader";
import { Claim, PlayerName, evidenceHref, type ClaimData } from "@/components/verdict/Claim";
import { carsFor } from "@/components/verdict/facts";
import { readIncidents } from "@/components/verdict/incidents";
import { fieldOf, movementWords } from "@/components/verdict/Movement";
import { PointsTable } from "@/components/verdict/PointsTable";
import { RuleButtons } from "@/components/verdict/RuleButtons";
import { Settled } from "@/components/verdict/Settled";
import { VoteButton, Voting, type Pending } from "@/components/verdict/Voting";
import { targetName } from "@/components/verdict/words";
import outlines from "@/data/outlines.json";
import { getEvidence, getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { PickTarget, Player, RuledCategory, VerdictCategory, VoteTarget } from "@/lib/types";
import { isWaiting, sides, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Verdict" };

/** One subject, edge to edge on its own surface. */
const BAND = "px-5 py-10 lg:px-8 lg:py-16";
const HEADING = "big text-2xl shadow-none! outline-none! lg:text-4xl";
const SPLIT = "lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:gap-20";

/** The weekend's track as a thin line, for a page that has nothing else to show yet. */
function Track({ location }: { location: string }) {
  const outline = outlines[placeFor(location).track as keyof typeof outlines];
  if (!outline) return null;
  const xs = outline.points.map((p) => p[0]);
  const ys = outline.points.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return (
    <svg aria-hidden viewBox={`${x - 20} ${y - 20} ${Math.max(...xs) - x + 40} ${Math.max(...ys) - y + 40}`} className="h-48 w-full text-chalk-soft lg:h-[26rem]">
      <polygon points={outline.points.map((p) => p.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function Standing({ players, totals }: { players: Player[]; totals: number[] }) {
  const gap = Math.abs(totals[0] - totals[1]);
  return (
    <div>
      <dl className="flex gap-10 lg:gap-16">
        {players.map((p, i) => (
          <div key={p.id} className="min-w-0">
            <dt className="text-chalk-soft"><PlayerName player={p} /></dt>
            <dd className="big tabular text-4xl lg:text-7xl">{totals[i]}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-chalk-soft">{gap === 0 ? "Level so far" : `${players[totals[0] > totals[1] ? 0 : 1].name} leads by ${gap} so far`}</p>
    </div>
  );
}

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
  const header = <PageHeader title="Verdict" detail={weekend.name} backHref={base} backLabel={`Back to ${weekend.name}`} aside={badge} />;

  const totals = players.map((p) => score?.players[p.id].total ?? 0);
  const [a, b] = totals;
  const outcome =
    a === b ? `Round ${weekend.round} is a draw` : `${(a > b ? left : right).name} takes round ${weekend.round}`;

  /** A page with nothing to judge: say why, and show where it was. */
  const nothing = (title: string, text: string, action?: ReactNode) => (
    <div className="grid flex-1 content-start gap-8 px-5 pt-2 pb-10 lg:grid-cols-2 lg:content-center lg:items-center lg:px-8">
      <div>
        <h2 className="big text-3xl lg:text-6xl">{title}</h2>
        <p className="mt-3 max-w-[40ch] text-chalk-soft lg:text-lg">{text}</p>
        {action}
      </div>
      <Track location={weekend.location} />
    </div>
  );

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
          nothing("The race was cancelled", `There's nothing to judge. ${counted}`)
        )}
        <section aria-labelledby="points" className={cx(BAND, "bg-lift")}>
          <h2 id="points" className={cx(HEADING, "mb-6")}>Points</h2>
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
        {nothing(
          cancelled ? "This weekend was cancelled" : "Results aren't in yet",
          cancelled ? "There's nothing to judge and nobody scores." : "Voting opens once the race results arrive.",
          <Link href={base} className="mt-4 inline-flex min-h-11 items-center underline decoration-current/40 underline-offset-4">
            Back to the weekend
          </Link>,
        )}
      </>
    );
  }

  const cars = carsFor(season, weekend, "race");
  const evidence = await getEvidence(weekend.id, "race");
  const name = (target: PickTarget | VoteTarget) => targetName(target, season.drivers, season.constructors);
  const data: ClaimData = {
    cars,
    field: fieldOf(cars),
    base,
    nameOf: name,
    // A penalty matters more than anything else race control said about a driver.
    incidentOf: (driverId) => {
      const row = evidence.find((r) => r.driverId === driverId);
      if (!row) return null;
      const found = readIncidents(row.incidents, season.drivers, driverId);
      const main = found.find((i) => i.penalty) ?? found[0];
      if (!main) return null;
      return `${main.penalty ? "Penalty: " : ""}${main.title}${main.lap === null ? "" : `, lap ${main.lap}`}`;
    },
  };
  const stateOf = (category: RuledCategory) => weekend.categories.find((s) => s.category === category);
  const rulingOf = (category: RuledCategory, predictorId: string) =>
    weekend.rulings.find((r) => r.category === category && r.predictorId === predictorId)?.cameTrue ?? null;
  const pickOf = (category: VerdictCategory, player: Player): PickTarget | null => {
    const pick = stateOf(category)?.picks[player.id];
    return pick?.category === category ? pick.target : null;
  };
  const pointsOf = (category: VerdictCategory, player: Player) =>
    score.players[player.id].lines.find((l) => l.category === category);

  /** Two answers facing each other, each under the name of whoever gave it. */
  const facing = (category: VerdictCategory, verb: "says" | "predicted", targetOf: (p: Player) => PickTarget | VoteTarget | null, revealed: boolean) => (
    <div className="grid grid-cols-2 gap-x-5 lg:gap-x-12">
      {players.map((p) => {
        const points = verb === "predicted" ? (pointsOf(category, p)?.points ?? 0) : 0;
        return (
          <div key={p.id} className="flex min-w-0 flex-col">
            <p className="mb-3 flex flex-wrap items-center justify-between gap-x-2 border-b border-white/12 pb-2">
              <PlayerName player={p}>{verb}</PlayerName>
              {points > 0 && <span className="tabular font-medium">+{points}</span>}
            </p>
            <Claim target={targetOf(p)} data={data} empty={revealed ? (verb === "says" ? "No vote" : "No pick") : "Hidden"} />
          </div>
        );
      })}
    </div>
  );

  /** What each player guessed before the race, small, under the answer it is judged against. */
  const guesses = (category: VerdictCategory, revealed: boolean) => (
    <div className="mt-8 lg:mt-10">
      <h3 className="text-chalk-soft">Predicted before the race</h3>
      <dl className="mt-3 grid grid-cols-2 gap-x-5 lg:gap-x-12">
        {players.map((p) => {
          const target = pickOf(category, p);
          const car = target?.type === "driver" ? cars.find((c) => c.driver.id === target.driverId) : undefined;
          const href = evidenceHref(base, target);
          const line = pointsOf(category, p);
          return (
            <div key={p.id} className="flex min-w-0 flex-col">
              <dt className="text-sm"><PlayerName player={p} /></dt>
              <dd className="mt-1 flex flex-col">
                <span className="text-lg font-medium wrap-break-word">
                  {car ? car.driver.lastName : target ? name(target) : revealed ? "No pick" : "Hidden"}
                </span>
                {car && <span className="text-sm text-chalk-soft">{movementWords(car)}</span>}
                {line && line.outcome !== "no_pick" && line.outcome !== "void" && (
                  <span className="text-sm">
                    {line.outcome === "pending" ? "Points pending" : line.points > 0 ? `+${line.points} points` : "No points"}
                  </span>
                )}
                {href && (
                  <Link href={href} className="inline-flex min-h-11 items-center self-start text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current">
                    See the evidence
                  </Link>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );

  const pending: Pending[] = [];
  let waitingOnThem = false;

  const sections = (["flop", "surprise"] as VerdictCategory[]).map((category, index) => {
    const state = stateOf(category);
    const verdict = weekend.verdicts.find((v) => v.category === category);
    if (!state) return null;
    const current = verdict?.rounds.find((r) => r.round === verdict.round);
    const voted = current?.votedBy.includes(me.id) ?? false;
    const theyVoted = current?.votedBy.includes(them.id) ?? false;
    const earlier = (verdict?.rounds ?? [])
      .filter((r) => r.round !== verdict?.round && r.votedBy.length === 2)
      .sort((x, y) => y.round - x.round);
    const split = verdict?.status === "voting" ? earlier[0] : undefined;
    const open = verdict?.status === "voting" && !state.voided;
    if (open && !voted) pending.push({ category, again: Boolean(split) });
    if (open && voted) waitingOnThem = true;
    const agreed = verdict?.status === "agreed" ? verdict.agreed : null;
    const settledRound = agreed ? verdict?.rounds.find((r) => r.round === verdict.round) : undefined;
    const history = (split ? earlier.slice(1) : earlier).filter((r) => r.round !== settledRound?.round);

    const answer = state.voided
      ? "The race was cancelled, so nobody scores."
      : agreed
        ? "Agreed. You both named the same one."
        : !open
          ? "Voting hasn't opened yet."
          : voted && current
            ? `Waiting for ${them.name}. Your vote is in: ${name(current.votes[me.id])}.`
            : split
              ? `You two don't agree, so vote again. ${theyVoted ? `${them.name} has voted.` : `${them.name} hasn't voted yet.`}`
              : `Who was it really? ${theyVoted ? `${them.name} has voted.` : `${them.name} hasn't voted yet.`}`;

    return (
      <section key={category} aria-labelledby={`verdict-${category}`} className={cx(BAND, SPLIT, index === 0 && "bg-lift")}>
        <div>
          <h2 id={`verdict-${category}`} tabIndex={-1} className={cx(HEADING, "flex items-center gap-3")}>
            <svg aria-hidden viewBox="0 0 12 12" className={cx("size-4 shrink-0 lg:size-6", category === "flop" ? "rotate-180 fill-flop" : "fill-surprise")}>
              <path d="M6 1 11.5 11h-11Z" />
            </svg>
            {CATEGORY_LABEL[category]}
          </h2>
          <p role="status" className="mt-2 max-w-[40ch] text-chalk-soft lg:mt-3 lg:text-lg">{answer}</p>
          {open && !voted && (
            <div className="mt-4 max-w-56 max-lg:hidden">
              <VoteButton category={category} again={Boolean(split)} />
            </div>
          )}
          {history.map((r) => (
            <dl key={r.round} className="mt-4 text-sm">
              <dt className="text-chalk-soft">Round {r.round}</dt>
              {players.map((p) => (
                <dd key={p.id} className="mt-1 flex gap-2">
                  <PlayerName player={p} />
                  <span className="min-w-0 wrap-break-word text-chalk-soft">{r.votes[p.id] ? name(r.votes[p.id]) : "No vote"}</span>
                </dd>
              ))}
            </dl>
          ))}
        </div>

        <div className="mt-7 min-w-0 lg:mt-0">
          {agreed ? (
            <>
              <div className="flex max-w-md">
                <Claim target={agreed} data={data} lead />
              </div>
              {guesses(category, state.revealed)}
            </>
          ) : split ? (
            <>
              {facing(category, "says", (p) => split.votes[p.id] ?? null, true)}
              {guesses(category, state.revealed)}
            </>
          ) : (
            facing(category, "predicted", (p) => pickOf(category, p), state.revealed)
          )}
          {/* On a phone the button comes after what there is to weigh up. */}
          {open && !voted && (
            <div className="mt-5 lg:hidden">
              <VoteButton category={category} again={Boolean(split)} />
            </div>
          )}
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

  /** The one thing still to decide, said first and biggest. */
  const next = pending[0];
  const lead = next
    ? {
        title: next.again ? `You don't agree on the ${lowerFirst(CATEGORY_LABEL[next.category])}` : `Who was the ${lowerFirst(CATEGORY_LABEL[next.category])}?`,
        text: next.again ? "Look at what you each said, then vote again." : "Vote on what happened in the race. You both have to agree.",
      }
    : toJudge
      ? { title: `Did ${them.name}'s call come true?`, text: `"${toJudge.text}"` }
      : waitingOnThem
        ? { title: `Waiting for ${them.name}`, text: "Your votes are in. This page updates by itself." }
        : owedToMe
          ? { title: `Waiting for ${them.name}`, text: "Your bold call still needs their ruling." }
          : { title: "Nothing to decide yet", text: "The points fill in as results arrive." };

  const boldAnswer = toJudge
    ? `${them.name}'s call is yours to judge.`
    : owedToMe
      ? `${them.name} still has to judge yours.`
      : calls.length > 0
        ? "All judged."
        : "Nobody made a call that needs judging this weekend.";

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend) || waitingOnThem || owedToMe} />
      {header}
      <Voting
        weekendId={weekend.id}
        drivers={season.drivers}
        teams={season.constructors}
        entries={weekend.entries}
        cars={cars}
        pending={pending}
        owed={toJudge ? { category: toJudge.category, label: `Judge ${them.name}'s ${lowerFirst(CATEGORY_LABEL[toJudge.category])}` } : null}
        settled={settled ? outcome : null}
      >
        {settled ? (
          <Settled
            title={outcome}
            players={players}
            scores={score.players}
            note={
              score.provisional
                ? "Everything is judged. Points can still change after the next-day recheck."
                : "Everything is judged. This one is in the books."
            }
          />
        ) : (
          <div className="px-5 pt-1 pb-10 lg:flex lg:items-end lg:justify-between lg:gap-16 lg:px-8 lg:pb-16">
            <div className="min-w-0">
              <h2 className="big max-w-[18ch] text-4xl wrap-break-word lg:text-6xl 2xl:text-7xl">{lead.title}</h2>
              <p className="mt-3 max-w-[52ch] wrap-break-word text-chalk-soft lg:text-lg">{lead.text}</p>
            </div>
            <div className="mt-8 shrink-0 lg:mt-0">
              <Standing players={players} totals={totals} />
            </div>
          </div>
        )}

        {sections}

        <section aria-labelledby="rulings" className={cx(BAND, SPLIT, "bg-lift")}>
          <div>
            <h2 id="rulings" className={HEADING}>Bold calls</h2>
            <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">{boldAnswer}</p>
          </div>
          {calls.length > 0 && (
            <ul className="mt-7 grid content-start gap-10 lg:mt-0 lg:grid-cols-2 lg:gap-12">
              {calls.map((call) => (
                <li key={`${call.category}-${call.predictor.id}`} className="flex min-w-0 flex-col">
                  <p className="text-chalk-soft">
                    <PlayerName player={call.predictor}>
                      {call.category === "bold" ? "called" : `picked for ${lowerFirst(CATEGORY_LABEL[call.category])}`}
                    </PlayerName>
                  </p>
                  <blockquote className="big mt-2 text-2xl text-balance wrap-break-word lg:text-3xl">{call.text}</blockquote>
                  <div className="mt-auto pt-4">
                    {call.predictor.id === me.id ? (
                      <p role="status">
                        {call.cameTrue === null
                          ? `Waiting for ${them.name} to judge this.`
                          : `${them.name} says it ${call.cameTrue ? "came true" : "didn't come true"}.`}
                      </p>
                    ) : (
                      <div className="max-w-sm">
                        <p className="text-chalk-soft">Did it come true?</p>
                        <RuleButtons
                          weekendId={weekend.id}
                          category={call.category}
                          cameTrue={call.cameTrue}
                          label={`Did ${call.predictor.name}'s call come true?`}
                        />
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="points" className={cx(BAND, SPLIT)}>
          <div>
            <h2 id="points" className={HEADING}>Points</h2>
            <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">
              {a === b ? `Level on ${a}.` : `${(a > b ? left : right).name} is ahead by ${Math.abs(a - b)}.`}
            </p>
            {(score.provisional || changed) && (
              <p className="mt-2 max-w-[40ch] text-sm text-chalk-soft">
                {changed ? "A result changed after a penalty, and these points include it." : "Provisional until every call is judged and results are rechecked."}
              </p>
            )}
          </div>
          <div className="mt-7 min-w-0 lg:mt-0">
            <PointsTable players={players} scores={score.players} hasSprint={weekend.hasSprint} />
          </div>
        </section>
      </Voting>
    </>
  );
}
