"use client";

import { motion } from "motion/react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import type { Constructor, Driver, Slot } from "@/lib/types";
import { Car, GridBox } from "./road";
import { ActionLink, BAR, TextLink, Who, type NextAction, type SideInfo } from "./shared";
import { CUT, Stage, useStage } from "./Stage";
import { useLockedFocus, useReveal } from "./useReveal";

export type Call =
  | { type: "driver"; driver: Driver; team?: Constructor; photo?: string | null }
  | { type: "team"; team: Constructor; photos?: (string | null)[] }
  | { type: "text"; text: string };

export interface CallSide extends SideInfo {
  call: Call | null;
  /** "+8", "0 points" or "Not decided yet". */
  result: string;
}

export interface VerdictRevealProps {
  title: string;
  sides: [CallSide, CallSide];
  seenKey: string;
  replay?: boolean;
  me: Slot;
  next: NextAction;
  replayHref?: string;
  /** Where the flop or surprise is voted on, once the race is in. */
  verdict?: NextAction;
}

const key = (call: Call | null) => (call?.type === "driver" ? call.driver.id : call?.type === "team" ? call.team.id : null);
const headline = (call: Call | null) =>
  call === null ? "No pick" : call.type === "driver" ? call.driver.lastName : call.type === "team" ? call.team.shortName : call.text;
const detail = (call: Call | null) =>
  call?.type === "driver" ? [call.driver.firstName, call.team?.name].filter(Boolean).join(", ") : call?.type === "team" ? "Both cars" : "";

const resultOf = (side: CallSide) => (side.call ? side.result : "");

/**
 * The two calls on the road, player 1 on the left and player 2 on the right. A car drives into each
 * box; a written call is painted there instead. The same call closes both into one white box.
 */
function Calls({ sides, same, shown, scored, roll, stage }: {
  sides: [CallSide, CallSide];
  same: boolean;
  shown: boolean;
  scored: boolean;
  roll: boolean;
  stage?: boolean;
}) {
  const written = sides.some((s) => s.call?.type === "text");
  return (
    <div
      className={cx(
        "relative mx-2 grid flex-1 gap-x-2 gap-y-6 rounded-2xl lg:mx-8 lg:min-h-0 lg:grid-cols-2 lg:gap-x-[2vw]",
        written ? "content-start lg:content-stretch" : "grid-cols-2",
        stage && "min-h-0",
        same && shown && "text-night",
      )}
    >
      {same && shown && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-2xl bg-chalk"
          initial={roll ? { opacity: 0, scaleY: 0.1 } : false}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ delay: 0.75, duration: 0.45, ease: CUT }}
        />
      )}
      {sides.map((side) => {
        const right = side.slot === 2;
        const call = shown && !side.sealed ? side.call : null;
        const cars = call?.type === "driver" ? [call.photo] : call?.type === "team" ? (call.photos ?? [null, null]) : [];
        const quiet = !same && "text-chalk-soft";
        return (
          <motion.section
            key={side.slot}
            aria-label={side.name}
            className={cx("relative flex min-h-0 min-w-0 flex-col items-center gap-3 py-3 lg:gap-[2vw]", !written && (right ? "lg:flex-row" : "lg:flex-row-reverse"))}
          >
            {call?.type !== "text" && (
              <div className={cx("relative flex w-full gap-1 overflow-hidden lg:min-h-0 lg:flex-none lg:self-stretch", call?.type === "team" ? "lg:w-[46%]" : "lg:w-[34%]", stage ? "min-h-0 flex-1" : "h-[clamp(9rem,30svh,18rem)] lg:h-auto")}>
                {!same && <GridBox className="inset-x-[6%] h-[14%] min-h-3 border-3 border-chalk/55" />}
                {cars.map((src, i) => (
                  <motion.span
                    key={i}
                    className="flex min-w-0 flex-1 py-[3%]"
                    initial={roll ? { opacity: 0, y: "110%" } : false}
                    animate={{ opacity: 1, y: "0%" }}
                    transition={{ delay: (side.slot - 1) * 0.2 + i * 0.08, duration: 0.8, ease: CUT }}
                  >
                    <Car src={src} colour={call?.team?.colour} className="size-full" />
                  </motion.span>
                ))}
                {side.sealed && side.locked && <LockIcon className="absolute inset-0 m-auto size-8 opacity-70" />}
              </div>
            )}
            <div
              className={cx(
                "flex w-full min-w-0 flex-col items-center gap-1.5 px-1 text-center wrap-break-word lg:flex-1 lg:gap-[1svh] lg:self-center",
                written && "my-auto",
                !written && (right ? "lg:items-start lg:text-left" : "lg:items-end lg:text-right"),
                written && "lg:max-h-full lg:overflow-y-auto",
              )}
            >
              <h2 className="flex max-w-full font-medium lg:text-2xl">
                <Who slot={side.slot} name={side.name} />
              </h2>
              <span aria-hidden className={cx("h-1 w-12 shrink-0 rounded-full lg:w-24", BAR[side.slot])} />
              {side.sealed ? (
                <p className="flex min-h-16 items-center gap-1.5 text-chalk-soft lg:text-xl">
                  {side.locked && <LockIcon />}
                  {side.locked ? "Locked" : "Not locked yet"}
                </p>
              ) : side.call === null ? (
                <p className={cx("lg:text-xl", quiet)}>No pick, 0 points</p>
              ) : !shown ? (
                <p className="min-h-16" />
              ) : side.call.type === "text" ? (
                <p className={cx("big max-w-[30ch] text-2xl leading-snug whitespace-pre-line lg:text-[clamp(2rem,3.8vw,6rem)]", stage && "line-clamp-6")}>{side.call.text}</p>
              ) : (
                <>
                  <p className="big max-w-full text-[min(8.5vw,2.75rem)] leading-none lg:text-[clamp(2.5rem,4.6vw,7.5rem)]">{headline(side.call)}</p>
                  <p className={cx("max-w-full text-sm lg:text-xl", quiet)}>{detail(side.call)}</p>
                </>
              )}
              <p className="big tabular min-h-8 pt-1 text-2xl lg:text-5xl">{scored ? resultOf(side) : ""}</p>
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}

/** Flop, surprise and bold: both calls land together, then stay side by side. */
export function VerdictReveal({ title, sides, seenKey, replay = false, next, replayHref, verdict }: VerdictRevealProps) {
  const waiting = sides.some((s) => s.sealed);
  const empty = sides.every((s) => s.missed);
  // With a side sealed or both missed there is nothing to play.
  const settled = waiting || empty;
  const reveal = useReveal(seenKey, 1, replay, !settled);
  const stage = useStage(reveal, settled, 2400);
  const done = settled || reveal.done;
  const sealed = sides.find((s) => s.sealed);
  const board = useLockedFocus();
  const same = !waiting && key(sides[0].call) !== null && key(sides[0].call) === key(sides[1].call);

  const lead = waiting
    ? sealed?.locked ? "Opening the picks" : `Waiting for ${sealed?.name}`
    : empty
      ? "Nobody picked this one"
      : same
        ? "Same pick"
        : sides.some((s) => s.call === null)
          ? `Only ${sides.find((s) => s.call)?.name} picked`
          : "Two different calls";
  const spoken = reveal.shown > 0 ? sides.map((s) => `${s.name}: ${s.call?.type === "driver" ? `${s.call.driver.firstName} ${s.call.driver.lastName}` : s.call?.type === "team" ? s.call.team.name : headline(s.call)}`).join(". ") : "";

  const line = "title gutter flex min-h-9 items-center justify-center text-center text-2xl wrap-break-word lg:text-[clamp(1.75rem,3vw,4rem)]";

  return (
    <>
      <Stage open={stage.open} onSkip={stage.skip} title={title} announce={spoken} finalFocus={board}>
        <p className={line}>{done ? lead : ""}</p>
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <Calls sides={sides} same={same} shown={reveal.shown > 0} scored={done} roll stage />
        </div>
      </Stage>

      <div
        ref={board}
        tabIndex={-1}
        role="group"
        aria-label="Both picks"
        data-fits
        className="asphalt -mt-px flex flex-1 flex-col pb-3 shadow-none! outline-none! lg:min-h-[30rem] lg:basis-0 lg:overflow-hidden lg:pb-[2svh]"
      >
        <p className={line}>{stage.landed && done ? lead : ""}</p>
        <div className="flex flex-1 flex-col pt-3 lg:min-h-0">
          <Calls sides={sides} same={same} shown={stage.landed} scored={done && !waiting} roll={false} />
        </div>
      </div>

      <BottomBar
        note={
          done && !waiting && (verdict || (replayHref && !empty)) ? (
            <span className="flex flex-wrap justify-center gap-x-6">
              {verdict && <TextLink href={verdict.href}>{verdict.label}</TextLink>}
              {replayHref && !empty && <TextLink href={replayHref}>Play the reveal again</TextLink>}
            </span>
          ) : undefined
        }
      >
        {done ? (
          <ActionLink action={next} />
        ) : (
          <Button variant="quiet" size="lg" onClick={stage.skip} className={reveal.asking ? "invisible" : undefined}>
            Show all
          </Button>
        )}
      </BottomBar>
    </>
  );
}
