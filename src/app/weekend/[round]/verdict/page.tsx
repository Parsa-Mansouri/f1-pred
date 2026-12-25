import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { lowerFirst } from "@/components/home/model";
import { calledOff } from "@/components/season/stats";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/PageHeader";
import { CarPic, tint } from "@/components/verdict/CarPic";
import { Claim, PlayerName, evidenceHref, type ClaimData } from "@/components/verdict/Claim";
import { carsFor } from "@/components/verdict/facts";
import { readIncidents } from "@/components/verdict/incidents";
import { fieldOf, movementWords } from "@/components/verdict/Movement";
import { PointsTable } from "@/components/verdict/PointsTable";
import { RuleButtons } from "@/components/verdict/RuleButtons";
import { Settled } from "@/components/verdict/Settled";
import { VoteButton, Voting, type Pending } from "@/components/verdict/Voting";
import { targetName } from "@/components/verdict/words";
import { Track } from "@/components/weekend/Track";
import { getEvidence, getScores, getWeekend } from "@/lib/data/season";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { PickTarget, Player, RuledCategory, VerdictCategory, VoteTarget } from "@/lib/types";
import { isWaiting, sides, weekendDone } from "@/lib/view";

export const metadata: Metadata = { title: "Verdict" };

/** One subject, edge to edge on its own surface. */
const BAND = "px-5 py-10 lg:px-8 lg:py-20";
const HEADING = "big text-2xl shadow-none! outline-none! lg:text-4xl";
const SPLIT = "lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:gap-20";
/** The picture that leads the page fills the first screen on a desktop, above the button. */
const STAGE = "flex flex-col px-3 pb-8 shadow-none! outline-none! lg:min-h-[calc(100svh-17rem)] lg:px-8 lg:pb-10";

const Mark = ({ category, className }: { category: VerdictCategory; className?: string }) => (
  <svg aria-hidden viewBox="0 0 12 12" className={cx("shrink-0", category === "flop" ? "rotate-180 fill-flop" : "fill-surprise", className)}>
    <path d="M6 1 11.5 11h-11Z" />
  </svg>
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
  /** The heading says the one thing that matters; what leads the page goes under it. */
  const header = (title: string, stage: ReactNode) => (
    <PageHeader
      title={title}
      detail={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {weekend.name}
          {badge}
        </span>
      }
      backHref={base}
      backLabel={`Back to ${weekend.name}`}
    >
      {stage}
    </PageHeader>
  );

  const totals = players.map((p) => score?.players[p.id].total ?? 0);
  const [a, b] = totals;
  const outcome =
    a === b ? `Round ${weekend.round} is a draw` : `${(a > b ? left : right).name} takes round ${weekend.round}`;

  /** A page with nothing to judge: say why, and show where it was. */
  const nothing = (title: string, text: string, action?: ReactNode) =>
    header(
      title,
      <div className="flex min-h-[calc(100svh-12rem)] flex-col px-5 pb-8 lg:min-h-[calc(100svh-14rem)] lg:px-8">
        <p className="max-w-[40ch] lg:text-xl">{text}</p>
        {action}
        <Track location={weekend.location} className="mt-6 min-h-56 w-full flex-1 basis-0 text-chalk" />
      </div>,
    );

  // No race means nothing to judge, but the other sessions still score.
  if (!raceIn && race?.cancelled && !cancelled && score) {
    const counted = weekend.hasSprint ? "Only qualifying and the sprint count." : "Only qualifying counts.";
    return (
      <>
        <LiveRefresh waiting={isWaiting(season, weekend)} />
        {weekendDone(weekend)
          ? header(
              outcome,
              <Settled
                title={outcome}
                players={players}
                scores={score.players}
                location={weekend.location}
                note={`The race was cancelled. ${counted}${score.provisional ? " Points can still change after the next-day recheck." : ""}`}
              />,
            )
          : nothing("The race was cancelled", `There's nothing to judge. ${counted}`)}
        <section aria-labelledby="points" className={BAND}>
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
        {nothing(
          cancelled ? "This weekend was cancelled" : "Results aren't in yet",
          cancelled ? "There's nothing to judge and nobody scores." : "Voting opens once the race results arrive.",
          <Link href={base} className="mt-2 inline-flex min-h-11 items-center self-start underline decoration-current/40 underline-offset-4">
            Back to the weekend
          </Link>,
        )}
      </>
    );
  }

  const cars = carsFor(season, weekend, "race");
  // The incidents are extra: voting has to work without them.
  const evidence = await getEvidence(weekend.id, "race").catch((error: unknown) => {
    console.error("Verdict: evidence unavailable", error);
    return [];
  });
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

  const pending: Pending[] = [];
  let waitingOnThem = false;

  /** Where each vote has got to. */
  const votes = (["flop", "surprise"] as VerdictCategory[]).flatMap((category) => {
    const state = stateOf(category);
    if (!state) return [];
    const verdict = weekend.verdicts.find((v) => v.category === category);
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
    const mine = open && voted && current ? current.votes[me.id] : null;
    // The last split is on screen until I vote again. After that it joins the history.
    const history = (split && !mine ? earlier.slice(1) : earlier).filter((r) => r.round !== settledRound?.round);

    const answer = state.voided
      ? "The race was cancelled, so nobody scores."
      : agreed
        ? "Agreed. You both named the same one."
        : !open
          ? "Voting hasn't opened yet."
          : mine
            ? `Waiting for ${them.name}. Your vote is in: ${name(mine)}.`
            : split
              ? `Your last votes didn't match. ${theyVoted ? `${them.name} has voted again.` : "Neither of you has voted again yet."}`
              : `Who was it really? ${theyVoted ? `${them.name} has voted.` : "Neither of you has voted yet."}`;

    return [{ category, state, open, voted, split, agreed, history, mine, answer }];
  });
  type Vote = (typeof votes)[number];

  /** What each side shows while a vote is open: their last votes, my vote against a blank, or what they predicted. */
  const sidesOf = (vote: Vote) =>
    players.map((p) => {
      if (vote.mine) {
        return { player: p, verb: "says", target: p.id === me.id ? vote.mine : null, empty: "Not in yet", points: 0 };
      }
      if (vote.split) return { player: p, verb: "says", target: vote.split.votes[p.id] ?? null, empty: "No vote", points: 0 };
      return {
        player: p,
        verb: "predicted",
        target: pickOf(vote.category, p),
        empty: vote.state.revealed ? "No pick" : "Hidden",
        points: pointsOf(vote.category, p)?.points ?? 0,
      };
    });

  /** Two answers facing each other, each under the name of whoever gave it. */
  const facing = (vote: Vote, look: "road" | "tile") => (
    <div className={cx("grid grid-cols-2", look === "road" ? "flex-1 content-center gap-x-4 lg:gap-x-0" : "gap-x-3 lg:gap-x-6")}>
      {sidesOf(vote).map((side, i) => (
        <div key={side.player.id} className={cx("flex min-w-0 flex-col", look === "road" && "lg:px-[2vw]", look === "road" && i === 1 && "lg:border-l-4 lg:border-dashed lg:border-chalk/35")}>
          <p className={cx("mb-3 flex items-center gap-x-3 lg:mb-2 lg:text-xl", look === "road" && "justify-center")}>
            <PlayerName player={side.player}>{side.verb}</PlayerName>
            {side.points > 0 && <span className="tabular font-medium">+{side.points}</span>}
          </p>
          <Claim target={side.target} data={data} empty={side.empty} look={look} />
        </div>
      ))}
    </div>
  );

  /** What each player guessed before the race, small, beside the answer it is judged against. */
  const guesses = (vote: Vote) => (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-6 lg:gap-x-10">
      {players.map((p) => {
        const target = pickOf(vote.category, p);
        const car = target?.type === "driver" ? cars.find((c) => c.driver.id === target.driverId) : undefined;
        const href = evidenceHref(base, target);
        const line = pointsOf(vote.category, p);
        return (
          <div key={p.id} className="flex min-w-0 flex-col">
            <dt className="mb-2"><PlayerName player={p} /></dt>
            <dd className="flex min-w-0 flex-col">
              {car && (
                <span className="block w-full max-w-md rounded-2xl p-2 lg:p-4" style={{ background: tint(car.team.colour) }}>
                  <CarPic car={car} />
                </span>
              )}
              <span className="mt-2 flex min-w-0 flex-col">
                <span className="big text-xl wrap-break-word lg:text-3xl">
                  {car ? car.driver.lastName : target ? name(target) : vote.state.revealed ? "No pick" : "Hidden"}
                </span>
                {car && <span className="text-sm text-chalk-soft lg:text-base">{movementWords(car)}</span>}
                {line && line.outcome !== "no_pick" && line.outcome !== "void" && (
                  <span className="text-sm font-medium lg:text-base">
                    {line.outcome === "pending" ? "Points pending" : line.points > 0 ? `+${line.points} points` : "No points"}
                  </span>
                )}
                {href && (
                  <Link href={href} className="inline-flex min-h-11 items-center self-start text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current">
                    See the evidence
                  </Link>
                )}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );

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
  const waiting = votes.find((v) => v.mine);
  /** The vote that leads the page on the road, if one does. */
  const lead = settled ? undefined : next ? votes.find((v) => v.category === next.category) : toJudge ? undefined : waiting;
  const title = settled
    ? outcome
    : next
      ? next.again ? `You don't agree on the ${lowerFirst(CATEGORY_LABEL[next.category])}` : `Who was the ${lowerFirst(CATEGORY_LABEL[next.category])}?`
      : toJudge
        ? `Did ${them.name}'s call come true?`
        : waitingOnThem || owedToMe
          ? `Waiting for ${them.name}`
          : "Nothing to decide yet";

  const quote = toJudge ?? (waitingOnThem ? undefined : calls.find((c) => c.predictor.id === me.id && c.cameTrue === null));
  const agreedOnRoad = settled
    ? votes.flatMap((v) =>
        v.agreed && !v.state.voided
          ? [{
              key: v.category,
              heading: (
                <>
                  <Mark category={v.category} className="size-4" />
                  {CATEGORY_LABEL[v.category]}
                </>
              ),
              claim: <Claim target={v.agreed} data={data} look="road" />,
            }]
          : [],
      )
    : [];
  const stage = settled ? (
    <Settled
      agreed={agreedOnRoad}
      title={outcome}
      players={players}
      scores={score.players}
      location={weekend.location}
      note={
        score.provisional
          ? "Everything is judged. Points can still change after the next-day recheck."
          : "Everything is judged. This one is in the books."
      }
    />
  ) : lead ? (
    <div id={`verdict-${lead.category}`} tabIndex={-1} role="group" aria-label={CATEGORY_LABEL[lead.category]} className={STAGE}>
      <p role="status" className="mb-4 flex items-start gap-3 px-2 lg:mb-2 lg:px-0 lg:text-xl">
        <Mark category={lead.category} className="mt-1 size-4 lg:size-5" />
        <span className="max-w-[60ch]">{lead.answer}</span>
      </p>
      {facing(lead, "road")}
    </div>
  ) : (
    <div className={cx(STAGE, "justify-center gap-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:gap-16")}>
      <div className="min-w-0 px-2 lg:px-0">
        {quote ? (
          <>
            <p className="text-chalk-soft lg:text-xl"><PlayerName player={quote.predictor}>called</PlayerName></p>
            <blockquote className="big mt-3 text-4xl text-balance wrap-break-word lg:text-[clamp(3rem,5vw,8rem)]">{`\u201c${quote.text}\u201d`}</blockquote>
          </>
        ) : (
          <p className="max-w-[40ch] lg:text-2xl">
            {waitingOnThem ? "Your votes are in. This page updates by itself." : "The points fill in as results arrive."}
          </p>
        )}
      </div>
      <Track location={weekend.location} className="h-44 w-full text-chalk lg:h-[min(48svh,40rem)]" />
    </div>
  );

  const boldAnswer = toJudge
    ? `${them.name}'s call is yours to judge.`
    : owedToMe
      ? `${them.name} still has to judge yours.`
      : calls.length > 0
        ? "All judged."
        : "Nobody made a call that needs judging this weekend.";

  // Paper surfaces take turns, starting with the page colour under the road.
  let bands = 0;
  const band = () => (bands++ % 2 ? "bg-lift" : "bg-night");

  const olderOf = (history: Vote["history"]) =>
    history.map((r) => (
      <dl key={r.round} className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
        <dt className="text-chalk-soft">Vote {r.round}</dt>
        {players.map((p) => (
          <dd key={p.id} className="flex min-w-0 gap-2">
            <PlayerName player={p} />
            <span className="min-w-0 wrap-break-word text-chalk-soft">{r.votes[p.id] ? name(r.votes[p.id]) : "No vote"}</span>
          </dd>
        ))}
      </dl>
    ));

  /** What you agreed on, side by side in red and gold, with each player's guess under it. */
  const judged = votes.filter((v) => v.agreed && lead !== v);
  const pair = judged.length > 1;
  const agreedBand = () => (
    <div key="agreed" className={cx("grid gap-4 px-3 py-8 lg:gap-6 lg:px-8 lg:py-16", pair && "lg:grid-cols-2", band())}>
      {judged.map(({ category, agreed, answer, history, state }) => (
        <section
          key={category}
          aria-labelledby={`verdict-${category}`}
          className={cx(
            "flex min-w-0 flex-col rounded-2xl p-4 lg:p-8",
            category === "flop" ? "bg-flop/12" : "bg-[#f5d778]/40",
            !pair && "lg:grid lg:grid-cols-2 lg:gap-16",
          )}
        >
          <div className="flex min-w-0 flex-col">
            <h2 id={`verdict-${category}`} tabIndex={-1} className={cx(HEADING, "flex items-center gap-3", category === "flop" ? "text-flop" : "text-surprise")}>
              <Mark category={category} className="size-4 lg:size-6" />
              {CATEGORY_LABEL[category]}
            </h2>
            <p role="status" className="mt-2 lg:mt-3 lg:text-lg">{settled && agreed && !state.voided ? `You both named ${name(agreed)}.` : answer}</p>
            {/* Once everything is judged the car is already on the road above. */}
            {!settled && agreed && (
              <div className="mt-5 flex min-w-0">
                <Claim target={agreed} data={data} look="bare" />
              </div>
            )}
          </div>
          <div className="mt-6 min-w-0 lg:self-end">
            <h3 className="mb-4 text-chalk-soft">Predicted before the race</h3>
            {guesses(judged.find((v) => v.category === category)!)}
            {olderOf(history)}
          </div>
        </section>
      ))}
    </div>
  );

  const sections = votes.map((vote) => {
    const { category, open, voted, split, agreed, history, mine, answer, state } = vote;
    const label = CATEGORY_LABEL[category];
    if (agreed && lead !== vote) return vote === judged[0] ? agreedBand() : null;
    const older = olderOf(history);

    // The vote on the road needs no second copy here: only what was predicted and voted before.
    if (lead === vote) {
      const predicted = Boolean(split || mine);
      if (!predicted && history.length === 0) return null;
      return (
        <section key={category} aria-labelledby={`before-${category}`} className={cx(BAND, SPLIT, band())}>
          <div>
            <h2 id={`before-${category}`} className={HEADING}>Before the race</h2>
            <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">What you each predicted for the {lowerFirst(label)}.</p>
          </div>
          <div className="mt-6 min-w-0 lg:mt-0">
            {predicted && guesses(vote)}
            {older}
          </div>
        </section>
      );
    }

    return (
      <section key={category} aria-labelledby={`verdict-${category}`} className={cx(BAND, band())}>
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-8">
          <div className="min-w-0">
            <h2 id={`verdict-${category}`} tabIndex={-1} className={cx(HEADING, "flex items-center gap-3")}>
              <Mark category={category} className="size-4 lg:size-6" />
              {label}
            </h2>
            <p role="status" className="mt-2 max-w-[48ch] text-chalk-soft lg:mt-3 lg:text-lg">{answer}</p>
          </div>
          {open && !voted && (
            <div className="w-64 shrink-0 max-lg:hidden">
              <VoteButton category={category} again={Boolean(split)} />
            </div>
          )}
        </div>

        <div className="mt-6 lg:mt-10">
          {facing(vote, "tile")}
          {Boolean(split || mine) && (
            <div className="mt-8">
              <h3 className="mb-4 text-chalk-soft">Predicted before the race</h3>
              {guesses(vote)}
            </div>
          )}
          {older}
        </div>
        {/* On a phone the button comes after what there is to weigh up. */}
        {open && !voted && !state.voided && (
          <div className="mt-5 lg:hidden">
            <VoteButton category={category} again={Boolean(split)} />
          </div>
        )}
      </section>
    );
  });

  const callsBand = band();
  const panel = callsBand === "bg-lift" ? "bg-night" : "bg-lift";

  return (
    <>
      <LiveRefresh waiting={isWaiting(season, weekend) || waitingOnThem || owedToMe} />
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
        {header(title, stage)}

        {sections}

        <section aria-labelledby="rulings" className={cx(BAND, callsBand)}>
          <h2 id="rulings" className={HEADING}>Bold calls</h2>
          <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">{boldAnswer}</p>
          {calls.length > 0 && (
            <ul className="mt-7 grid gap-4 lg:mt-10 lg:grid-cols-2 lg:gap-6">
              {calls.map((call) => (
                <li key={`${call.category}-${call.predictor.id}`} className={cx("flex min-w-0 flex-col rounded-2xl p-5 lg:p-8", panel)}>
                  <p className="text-chalk-soft">
                    <PlayerName player={call.predictor}>
                      {call.category === "bold" ? "called" : `picked for ${lowerFirst(CATEGORY_LABEL[call.category])}`}
                    </PlayerName>
                  </p>
                  <blockquote className="big mt-3 text-3xl text-balance wrap-break-word lg:text-5xl">{`\u201c${call.text}\u201d`}</blockquote>
                  <div className="mt-auto pt-5">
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

        <section aria-labelledby="points" className={cx(BAND, SPLIT, band())}>
          <div>
            <h2 id="points" className={HEADING}>Points</h2>
            <p className="mt-2 text-chalk-soft lg:mt-3 lg:text-lg">
              {settled ? "Where each point came from." : a === b ? `Level on ${a}.` : `${(a > b ? left : right).name} is ahead by ${Math.abs(a - b)}.`}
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
