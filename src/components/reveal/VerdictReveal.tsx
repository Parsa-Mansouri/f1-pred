"use client";

import { AnimatePresence, motion } from "motion/react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import type { Constructor, Driver, Slot } from "@/lib/types";
import { ActionLink, BAR, TextLink, Who, type NextAction, type SideInfo } from "./shared";
import { CUT, Stage, useStage } from "./Stage";
import { useLockedFocus, useReveal } from "./useReveal";

export type Call =
  | { type: "driver"; driver: Driver; team?: Constructor }
  | { type: "team"; team: Constructor }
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
const colour = (call: Call | null) => (call && call.type !== "text" ? (call.team?.colour ?? "var(--color-rule)") : null);
const detail = (call: Call | null) =>
  call?.type === "driver" ? [call.driver.firstName, call.team?.name].filter(Boolean).join(", ") : call?.type === "team" ? "Both cars" : "";

/** Both calls arrive from opposite ends and meet, or become one. */
function Meeting({ sides, same }: { sides: [CallSide, CallSide]; same: boolean }) {
  const shown = same ? [sides[0]] : sides;
  return (
    <div className="absolute inset-0">
      {same && (
        <motion.span
          aria-hidden
          className="absolute inset-0 bg-chalk"
          initial={{ opacity: 0, scaleY: 0.04 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ delay: 0.35, duration: 0.45, ease: CUT }}
        />
      )}
      <div
        className={cx(
          "gutter relative flex size-full flex-col items-center justify-center gap-[6svh] overflow-hidden text-center",
          same ? "text-night" : "lg:grid lg:grid-cols-2 lg:content-center lg:gap-16",
        )}
      >
        {shown.map((side, at) => {
          const text = side.call?.type === "text";
          return (
            <motion.div
              key={side.slot}
              className="flex w-full min-w-0 flex-col items-center gap-3"
              initial={{ opacity: 0, scale: 1.2, x: same ? 0 : at === 0 ? "-20%" : "20%" }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              transition={{ delay: same ? 0 : at * 0.2, duration: 0.8, ease: CUT }}
            >
              <p className={cx("flex max-w-full justify-center gap-4 text-lg font-medium lg:text-2xl", !same && "text-chalk-soft")}>
                {(same ? sides : [side]).map((s) => (
                  <Who key={s.slot} slot={s.slot} name={s.name} />
                ))}
              </p>
              <p
                className={cx(
                  "big max-w-full wrap-break-word",
                  text ? "line-clamp-6 text-[min(7vw,4.5svh,3.5rem)] leading-tight" : "text-[min(14vw,12svh,11rem)] leading-none lg:text-[min(7.5vw,14svh,12rem)]",
                )}
              >
                {headline(side.call)}
              </p>
              {colour(side.call) && <span aria-hidden className="h-1.5 w-20 rounded-full" style={{ background: colour(side.call)! }} />}
              <p className="max-w-full text-base lg:text-xl">{detail(side.call)}</p>
            </motion.div>
          );
        })}
      </div>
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
  const text = sides.some((s) => s.call?.type === "text");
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

  return (
    <>
      <Stage open={stage.open} onSkip={stage.skip} title={title} announce={spoken} finalFocus={board}>
        <AnimatePresence>
          {reveal.shown > 0 ? (
            <motion.div key="calls" className="absolute inset-0">
              <Meeting sides={sides} same={same} />
            </motion.div>
          ) : (
            <motion.p
              key="open"
              className="big gutter absolute inset-0 grid place-items-center text-center text-[min(12vw,11svh,9rem)]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.2 }}
              transition={{ duration: 0.4, ease: CUT }}
            >
              {sides[0].name} and {sides[1].name}
            </motion.p>
          )}
        </AnimatePresence>
      </Stage>

      <div ref={board} tabIndex={-1} role="group" aria-label="Both picks" className="shadow-none! outline-none!">
        <p className={cx("gutter big pb-5 text-2xl wrap-break-word lg:pb-8 lg:text-[2.75rem]", !stage.landed && "opacity-0")}>
          {done ? lead : ""}
        </p>
        <div
          className={cx(
            "gutter grid gap-y-8 pb-8 lg:gap-x-16",
            same && "mx-5 rounded-2xl bg-chalk py-6 text-night lg:mx-8",
            text ? "lg:grid-cols-2" : "grid-cols-2 gap-x-4",
          )}
        >
          {sides.map((side) => {
            const right = side.slot === 2 && !text;
            const result = done && !waiting && side.call ? side.result : "";
            return (
              <motion.section
                key={side.slot}
                aria-label={side.name}
                className={cx("flex min-w-0 flex-col gap-2 wrap-break-word", right && "items-end text-right", text && "border-l-4 pl-4 lg:pl-6", text && (side.slot === 1 ? "border-parsa" : "border-amir"))}
                initial={false}
                animate={stage.landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={reveal.still || !stage.landed ? { duration: 0 } : { delay: (side.slot - 1) * 0.08, duration: 0.45, ease: CUT }}
              >
                <h2 className="flex max-w-full font-medium lg:text-lg">
                  <Who slot={side.slot} name={side.name} />
                </h2>
                {side.sealed ? (
                  <div className="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-lift p-3 text-center text-chalk-soft">
                    <span aria-hidden className={cx("h-1 w-10 rounded-full", BAR[side.slot])} />
                    {side.locked && <LockIcon className="size-6" />}
                    <p>{side.locked ? "Locked" : "Not locked yet"}</p>
                  </div>
                ) : side.call === null ? (
                  <p className="text-chalk-soft">No pick, 0 points</p>
                ) : side.call.type === "text" ? (
                  <p className="big max-w-[30ch] text-2xl leading-snug whitespace-pre-line lg:text-4xl">{side.call.text}</p>
                ) : (
                  <>
                    <p className="big max-w-full text-[min(9vw,3rem)] leading-none lg:text-[clamp(3rem,6vw,8rem)]">{headline(side.call)}</p>
                    <span aria-hidden className="h-1.5 w-14 rounded-full" style={{ background: colour(side.call)! }} />
                    <p className={cx("max-w-full text-sm lg:text-lg", !same && "text-chalk-soft")}>{detail(side.call)}</p>
                  </>
                )}
                <p className="big tabular min-h-8 pt-1 text-2xl lg:text-4xl">{result}</p>
              </motion.section>
            );
          })}
        </div>

        <div className="gutter flex min-h-11 flex-wrap gap-x-6 pb-4">
          {done && !waiting && verdict && <TextLink href={verdict.href}>{verdict.label}</TextLink>}
          {done && !waiting && replayHref && !empty && <TextLink href={replayHref}>Play the reveal again</TextLink>}
        </div>
      </div>

      <BottomBar>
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
