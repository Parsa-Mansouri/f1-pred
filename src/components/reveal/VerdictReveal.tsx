"use client";

import { motion, useReducedMotion } from "motion/react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { FADE } from "@/components/ui/motion";
import type { Constructor, Driver, Slot } from "@/lib/types";
import { ActionLink, FILL, TextLink, type NextAction, type SideInfo } from "./shared";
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
  sides: [CallSide, CallSide];
  seenKey: string;
  replay?: boolean;
  me: Slot;
  next: NextAction;
  replayHref?: string;
  /** Where the flop or surprise is voted on, once the race is in. */
  verdict?: NextAction;
}

const SLAM = { type: "spring", bounce: 0.2, visualDuration: 0.45 } as const;
const STRIPES = "bg-[repeating-linear-gradient(135deg,var(--color-lift-2)_0_6px,var(--color-night)_6px_12px)]";

const key = (call: Call | null) => (call?.type === "driver" ? call.driver.id : call?.type === "team" ? call.team.id : null);

/** Flop, surprise and bold: both calls land together. */
export function VerdictReveal({ sides, seenKey, replay = false, me, next, replayHref, verdict }: VerdictRevealProps) {
  const waiting = sides.some((s) => s.sealed);
  const empty = sides.every((s) => s.missed);
  // With a side sealed or both missed there is nothing to play.
  const settled = waiting || empty;
  const { shown, done: played, asking, still, showAll } = useReveal(seenKey, 1, replay, !settled);
  const done = settled || played;
  const on = settled || shown > 0;
  const quiet = settled || still;
  const sealed = sides.find((s) => s.sealed);
  const reduced = useReducedMotion();
  const board = useLockedFocus();
  // Sentences need the full width; plates sit side by side.
  const stacked = sides.some((s) => s.call?.type === "text");
  const same = !waiting && key(sides[0].call) !== null && key(sides[0].call) === key(sides[1].call);

  return (
    <>
      <div ref={board} tabIndex={-1} role="group" aria-label="Both picks" className="px-4 pt-1 pb-3 shadow-none! outline-none!">
        <div className={cx("grid overflow-x-clip", stacked ? "grid-cols-1 gap-3" : "grid-cols-2 gap-1")}>
          {sides.map((side, at) => {
            const away = { opacity: 0, x: reduced ? 0 : at === 0 ? "-110%" : "110%" };
            const landed = side.sealed || on;
            const result = done && !waiting && side.call ? side.result : "";
            return (
              <section key={side.slot} aria-label={side.name} className="flex min-w-0 flex-col">
                <div className={cx("rounded-t-plate flex items-center gap-3 px-3 py-2 font-bold", FILL[side.slot])}>
                  <h2 className="min-w-0 flex-1 truncate">{side.name}</h2>
                  {stacked && result && <p className="display shrink-0 text-2xl leading-none">{result}</p>}
                </div>
                <div className={cx("rounded-b-plate relative flex-1 bg-lift-2", stacked ? "min-h-28" : "min-h-48")}>
                  <motion.div
                    aria-hidden={!landed}
                    className={cx(
                      "rounded-b-plate flex h-full flex-col justify-center gap-1 p-3 wrap-break-word",
                      stacked ? "min-h-28" : "min-h-48 items-center text-center",
                      side.sealed ? side.locked && STRIPES : "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)]",
                    )}
                    initial={away}
                    animate={landed ? { opacity: 1, x: 0 } : away}
                    transition={quiet ? { duration: 0 } : reduced ? FADE : SLAM}
                  >
                    {side.sealed ? (
                      side.locked ? (
                        <p className="flex items-center gap-1.5 font-semibold">
                          <LockIcon />
                          Locked
                        </p>
                      ) : (
                        <p className="font-semibold text-chalk-soft">Not locked yet</p>
                      )
                    ) : side.call === null ? (
                      <p className="font-semibold text-chalk-soft">No pick, 0 points</p>
                    ) : side.call.type === "text" ? (
                      <p className="text-lg leading-snug font-semibold whitespace-pre-line">{side.call.text}</p>
                    ) : (
                      <>
                        <span aria-hidden className="h-2 w-12 rounded-full" style={{ background: side.call.team?.colour ?? "var(--color-rule)" }} />
                        <p className={cx("display max-w-full", side.call.type === "driver" ? "text-7xl" : "text-5xl")}>
                          {side.call.type === "driver" ? <span aria-hidden>{side.call.driver.code}</span> : side.call.team.shortName}
                        </p>
                        <p className="max-w-full font-semibold">
                          {side.call.type === "driver" ? `${side.call.driver.firstName} ${side.call.driver.lastName}` : side.call.team.name}
                        </p>
                        <p className="max-w-full text-sm text-chalk-soft">
                          {side.call.type === "driver" ? side.call.team?.name : "Both cars"}
                        </p>
                      </>
                    )}
                  </motion.div>
                </div>
                {!stacked && sides.some((s) => s.result) && (
                  <p className="display flex min-h-10 items-center justify-center text-2xl">{result}</p>
                )}
              </section>
            );
          })}
        </div>

        <div className="flex min-h-14 flex-col items-center justify-center pt-3 text-center">
          {waiting ? (
            <p className="display w-full truncate text-3xl">
              {sealed?.locked ? "Opening the picks" : `Waiting for ${sealed?.name}`}
            </p>
          ) : (
            done && (
              <>
                {same && <p className="display text-2xl">Same pick</p>}
                <div className="flex flex-wrap justify-center">
                  {verdict && <TextLink href={verdict.href}>{verdict.label}</TextLink>}
                  {replayHref && !empty && <TextLink href={replayHref}>Play the reveal again</TextLink>}
                </div>
              </>
            )
          )}
        </div>
      </div>

      <BottomBar>
        {!done ? (
          <Button variant="quiet" size="lg" onClick={showAll} className={asking ? "invisible" : undefined}>
            Show all
          </Button>
        ) : (
          <ActionLink action={next} player={me} />
        )}
      </BottomBar>
    </>
  );
}
