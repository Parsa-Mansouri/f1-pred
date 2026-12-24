"use client";

import { motion, useReducedMotion } from "motion/react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { FADE } from "@/components/ui/motion";
import { Plate } from "@/components/ui/Plate";
import type { Slot } from "@/lib/types";
import { ActionLink, SideName, TextLink, type Cell, type NextAction, type SideInfo } from "./shared";
import { useReveal } from "./useReveal";

export interface BoardSide extends SideInfo {
  /** One per place. Null when sealed or missed. */
  cells: Cell[] | null;
}

export interface RevealBoardProps {
  size: number;
  sides: [BoardSide, BoardSide];
  seenKey: string;
  replay?: boolean;
  me: Slot;
  next: NextAction;
  replayHref?: string;
}

const LAND = { type: "spring", bounce: 0.18, visualDuration: 0.35 } as const;

/** Two boards that fill against each other, from last place up to P1. */
export function RevealBoard({ size, sides, seenKey, replay = false, me, next, replayHref }: RevealBoardProps) {
  const waiting = sides.some((s) => s.sealed);
  const { shown, done, still, showAll } = useReveal(seenKey, size, replay, !waiting);
  // Nothing to reveal while a side is sealed: your own board is simply there.
  const count = waiting ? size : shown;
  const quiet = waiting || still;
  const reduced = useReducedMotion();
  const other = sides.find((s) => s.sealed);

  const spoken = (i: number) =>
    sides
      .map((s) => {
        const d = s.cells?.[i]?.driver;
        return `${s.name}: ${d ? `${d.firstName} ${d.lastName}` : "no pick"}`;
      })
      .join(", ");
  const latest = !waiting && !still && !done && count > 0 ? `Position ${size - count + 1}. ${spoken(size - count)}` : "";

  return (
    <>
      <div className="px-4 pt-1 pb-3">
        <div className="grid grid-cols-[1fr_2rem_1fr] gap-x-1 pb-2">
          <SideName side={sides[0]} showTotal={done && !waiting} />
          <span />
          <SideName side={sides[1]} showTotal={done && !waiting} />
        </div>

        <ol className="flex flex-col gap-1 overflow-x-clip">
          {Array.from({ length: size }, (_, i) => {
            const on = size - 1 - i < count;
            const [a, b] = sides.map((s) => s.cells?.[i]?.driver?.id);
            const same = !waiting && a !== undefined && a === b;
            return (
              <li key={i} className="relative grid grid-cols-[1fr_2rem_1fr] items-center gap-x-1 p-0.5">
                {same && (
                  <motion.span
                    aria-hidden
                    className="rounded-plate absolute inset-0 bg-ink"
                    initial={{ opacity: 0, scaleX: reduced ? 1 : 0.2 }}
                    animate={on ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: reduced ? 1 : 0.2 }}
                    transition={quiet ? { duration: 0 } : reduced ? FADE : { ...LAND, delay: 0.25 }}
                  />
                )}
                {sides.map((side, at) => {
                  const cell = side.cells?.[i];
                  const landed = side.sealed || on;
                  return (
                    <div key={side.slot} className={cx("relative h-12 min-w-0", at === 0 ? "col-start-1 row-start-1" : "col-start-3 row-start-1")}>
                      <span aria-hidden className="rounded-plate absolute inset-0 bg-slot shadow-[inset_0_2px_3px_rgb(20_22_31/0.14)]" />
                      {(cell || side.sealed) && (
                        <motion.div
                          aria-hidden={!landed}
                          className="relative"
                          initial={{ opacity: 0, x: reduced ? 0 : at === 0 ? "-110%" : "110%" }}
                          animate={landed ? { opacity: 1, x: 0 } : { opacity: 0, x: reduced ? 0 : at === 0 ? "-110%" : "110%" }}
                          transition={quiet ? { duration: 0 } : reduced ? FADE : LAND}
                        >
                          <Plate
                            driver={cell?.driver}
                            team={cell?.team}
                            state={side.sealed ? "sealed" : (cell?.outcome ?? "filled")}
                            points={cell?.points}
                            showName={false}
                          />
                        </motion.div>
                      )}
                    </div>
                  );
                })}
                <span
                  aria-hidden
                  className={cx("display relative col-start-2 row-start-1 text-center text-2xl", same && on && "text-white")}
                >
                  {i + 1}
                </span>
                <span className="sr-only">
                  Position {i + 1}
                  {same && on ? ", same pick" : ""}
                </span>
              </li>
            );
          })}
        </ol>

        <p role="status" className="sr-only">
          {latest}
        </p>
        <div className="flex min-h-14 items-center justify-center pt-1 text-center">
          {waiting ? (
            <p className="display text-3xl wrap-break-word">Waiting for {other?.name}</p>
          ) : (
            done && replayHref && <TextLink href={replayHref}>Play the reveal again</TextLink>
          )}
        </div>
      </div>

      <BottomBar>
        {!waiting && !done ? (
          <Button variant="quiet" size="lg" onClick={showAll}>
            Show all
          </Button>
        ) : (
          <ActionLink action={next} player={me} />
        )}
      </BottomBar>
    </>
  );
}
