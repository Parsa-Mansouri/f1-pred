"use client";

import { AnimatePresence, motion } from "motion/react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import type { Slot } from "@/lib/types";
import { ActionLink, BAR, SideName, TextLink, Who, type Cell, type NextAction, type SideInfo } from "./shared";
import { CUT, Stage, useStage } from "./Stage";
import { useLockedFocus, useReveal } from "./useReveal";

export interface BoardSide extends SideInfo {
  /** One per place. Null when sealed or missed. */
  cells: Cell[] | null;
}

export interface RevealBoardProps {
  title: string;
  size: number;
  sides: [BoardSide, BoardSide];
  seenKey: string;
  replay?: boolean;
  me: Slot;
  next: NextAction;
  replayHref?: string;
}

/** One place on the title sequence: the two picks come in from opposite ends and meet. */
function Card({ position, sides, same }: { position: number; sides: [BoardSide, BoardSide]; same: boolean }) {
  const name = (at: 0 | 1) => sides[at].cells?.[position - 1]?.driver?.lastName ?? "No pick";
  const bar = (at: 0 | 1) => sides[at].cells?.[position - 1]?.team?.colour ?? "var(--color-rule)";
  const huge = "big max-w-full text-[min(13vw,11svh,11rem)] leading-none whitespace-nowrap";

  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.22, ease: "easeIn" }}
    >
      {same && (
        <motion.span
          aria-hidden
          className="absolute inset-0 bg-chalk"
          initial={{ opacity: 0, scaleY: 0.04 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ delay: 0.2, duration: 0.3, ease: CUT }}
        />
      )}
      <div className={cx("gutter relative flex size-full flex-col items-center justify-center gap-[3svh] text-center", same && "text-night")}>
        <motion.p
          className="big tabular text-[min(22vw,14svh,12rem)] leading-none"
          initial={{ opacity: 0, scale: 1.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: CUT }}
        >
          P{position}
        </motion.p>
        {same ? (
          <motion.div
            className="flex max-w-full flex-col items-center gap-3"
            initial={{ opacity: 0, scale: 1.25 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.12, duration: 0.45, ease: CUT }}
          >
            <p className={huge}>{name(0)}</p>
            <span aria-hidden className="h-1.5 w-24 rounded-full" style={{ background: bar(0) }} />
            <p className="flex gap-4 text-lg font-medium lg:text-2xl">
              <Who slot={1} name={sides[0].name} />
              <Who slot={2} name={sides[1].name} />
            </p>
          </motion.div>
        ) : (
          <div className="grid w-full gap-[4svh] lg:grid-cols-2 lg:gap-16">
            {([0, 1] as const).map((at) => (
              <motion.div
                key={at}
                className={cx("flex min-w-0 flex-col gap-2", at === 0 ? "items-start lg:items-end" : "items-end lg:items-start")}
                initial={{ opacity: 0, x: at === 0 ? "-18%" : "18%" }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.06, duration: 0.55, ease: CUT }}
              >
                <p className="flex max-w-full text-lg font-medium text-chalk-soft lg:text-2xl">
                  <Who slot={sides[at].slot} name={sides[at].name} />
                </p>
                <p className={cx(huge, "lg:text-[min(7.8vw,16svh,14rem)]")}>{name(at)}</p>
                <span aria-hidden className="h-1.5 w-16 rounded-full" style={{ background: bar(at) }} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const verdict = (cell: Cell) =>
  cell.outcome === "hit" ? `Exact, +${cell.points}` : cell.outcome === "near" ? `Close, +${cell.points}` : cell.outcome === "miss" ? "Missed" : "";

/** One side of a settled row. `inner` is the edge that faces the position number. */
function Pick({ cell, side, joined }: { cell?: Cell; side: BoardSide; joined: boolean }) {
  const right = side.slot === 2;
  const driver = cell?.driver;
  return (
    <div className={cx("flex min-w-0 items-center gap-2.5 lg:gap-4", !right && "flex-row-reverse text-right")}>
      <span aria-hidden className="h-9 w-1 shrink-0 rounded-full lg:h-12" style={{ background: driver ? (cell.team?.colour ?? "var(--color-rule)") : "transparent" }} />
      <div className="min-w-0">
        <p className={cx("big truncate text-[min(5.8vw,1.5rem)] leading-tight lg:text-[clamp(1.5rem,2.6vw,3.25rem)]", !driver && "text-chalk-soft")}>
          <span className="sr-only">{side.name}: </span>
          <span aria-hidden>{driver?.lastName ?? "No pick"}</span>
          <span className="sr-only">{driver ? `${driver.firstName} ${driver.lastName}` : "No pick"}</span>
        </p>
        <p className={cx("tabular min-h-5 text-sm leading-5", joined ? "text-night" : cell?.outcome === "miss" || !cell?.outcome ? "text-chalk-soft" : "text-chalk")}>
          {cell ? verdict(cell) : ""}
        </p>
      </div>
    </div>
  );
}

/** Two sets of picks, place by place: first as a title sequence, then as one calm comparison. */
export function RevealBoard({ title, size, sides, seenKey, replay = false, next, replayHref }: RevealBoardProps) {
  const waiting = sides.some((s) => s.sealed);
  const empty = sides.every((s) => s.missed);
  // With a side sealed or both missed there is nothing to play: the board is simply there.
  const settled = waiting || empty;
  const reveal = useReveal(seenKey, size, replay, !settled);
  const stage = useStage(reveal, settled, 1500);
  const done = settled || reveal.done;
  const count = settled ? size : reveal.shown;
  const other = sides.find((s) => s.sealed);
  const board = useLockedFocus();

  const [first, second] = sides.map((s) => s.cells);
  const sameAt = (i: number) => Boolean(first?.[i]?.driver && first[i].driver.id === second?.[i]?.driver?.id);
  const matches = Array.from({ length: size }, (_, i) => i).filter(sameAt).length;

  const spoken = (i: number) =>
    sides
      .map((s) => {
        const d = s.cells?.[i]?.driver;
        return `${s.name}: ${d ? `${d.firstName} ${d.lastName}` : "no pick"}`;
      })
      .join(", ");
  const position = size - count + 1;
  const latest = stage.open && count > 0 ? `Position ${position}. ${spoken(position - 1)}${sameAt(position - 1) ? ". Same pick." : ""}` : "";

  const headline = waiting
    ? other?.locked ? "Opening the picks" : `Waiting for ${other?.name}`
    : empty
      ? "Nobody picked this one"
      : first && second
        ? matches === 0 ? "No places match" : matches === size ? "Every place matches" : `${matches} of ${size} places match`
        : `Only ${sides.find((s) => s.cells)?.name} picked`;

  return (
    <>
      <Stage open={stage.open} onSkip={stage.skip} title={title} announce={latest} finalFocus={board}>
        <AnimatePresence>
          {count > 0 ? (
            <Card key={position} position={position} sides={sides} same={sameAt(position - 1)} />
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
        <div aria-hidden className="gutter absolute inset-x-0 bottom-0 mx-auto flex max-w-md gap-1.5">
          {Array.from({ length: size }, (_, i) => (
            <span key={i} className={cx("h-1 flex-1 rounded-full mix-blend-difference", i < count ? "bg-chalk" : "bg-white/20")} />
          ))}
        </div>
      </Stage>

      <div
        ref={board}
        tabIndex={-1}
        role="group"
        aria-label="Both picks"
        className="gutter pb-8 shadow-none! outline-none! lg:grid lg:grid-cols-[minmax(15rem,1fr)_minmax(0,3fr)] lg:items-start lg:gap-12"
      >
        <div className={cx("transition-opacity duration-500 lg:sticky lg:top-6", !stage.landed && "opacity-0")}>
          <p className="big text-2xl wrap-break-word lg:text-[2.75rem]">{done ? headline : ""}</p>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:mt-8">
            <SideName side={sides[0]} showTotal={done && !waiting} />
            <SideName side={sides[1]} showTotal={done && !waiting} />
          </div>
          {replayHref && !empty && <div className="min-h-11 pt-1">{done && <TextLink href={replayHref}>Play the reveal again</TextLink>}</div>}
        </div>

        {!empty && (
          <ol className="mt-4 grid auto-rows-fr grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] gap-y-1.5 lg:mt-0 lg:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)] lg:gap-y-3">
            {Array.from({ length: size }, (_, i) => {
              const same = !waiting && sameAt(i);
              return (
                <motion.li
                  key={i}
                  className={cx(
                    "col-span-3 col-start-1 grid min-h-14 grid-cols-subgrid items-center rounded-2xl py-1 lg:min-h-22",
                    same && "bg-chalk text-night",
                  )}
                  // Placed by hand, so a sealed side's panel can stand across all the rows.
                  style={{ gridRow: i + 1 }}
                  initial={false}
                  animate={stage.landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                  transition={reveal.still || !stage.landed ? { duration: 0 } : { delay: i * 0.06, duration: 0.45, ease: CUT }}
                >
                  {sides.map((side) =>
                    side.sealed ? null : (
                      <div key={side.slot} className={cx("row-start-1 min-w-0", side.slot === 1 ? "col-start-1 pl-2" : "col-start-3 pr-2")}>
                        <Pick cell={side.cells?.[i]} side={side} joined={same} />
                      </div>
                    ),
                  )}
                  <span className="big tabular col-start-2 row-start-1 text-center text-2xl lg:text-4xl">
                    <span aria-hidden>{i + 1}</span>
                    <span className="sr-only">
                      Position {i + 1}
                      {same ? ", same pick" : ""}
                    </span>
                  </span>
                </motion.li>
              );
            })}
            {sides.map(
              (side) =>
                side.sealed && (
                  <li
                    key={side.slot}
                    className={cx(
                      "relative flex flex-col items-center justify-center gap-2 rounded-2xl bg-lift p-3 text-center text-chalk-soft",
                      side.slot === 1 ? "col-start-1" : "col-start-3",
                    )}
                    style={{ gridRow: `1 / span ${size}` }}
                  >
                    <span aria-hidden className={cx("h-1 w-10 rounded-full", BAR[side.slot])} />
                    {side.locked && <LockIcon className="size-6" />}
                    <span className="max-w-full wrap-break-word">
                      {side.locked ? `${side.name}'s picks are sealed` : `${side.name} is still choosing`}
                    </span>
                  </li>
                ),
            )}
          </ol>
        )}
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
