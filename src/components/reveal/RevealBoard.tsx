"use client";

import { motion } from "motion/react";
import { useEffect, type CSSProperties } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import type { Slot } from "@/lib/types";
import { Car, GridBox, Points, Scores, type ScoreSide } from "./road";
import { ActionLink, BAR, TextLink, type Cell, type NextAction, type SideInfo } from "./shared";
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

const spokenOutcome = (cell: Cell) =>
  cell.outcome === "hit" ? `exact, ${cell.points} points` : cell.outcome === "near" ? `close, ${cell.points} points` : cell.outcome === "miss" ? "missed" : "";

/** One player's answer for one place: the car, the surname and, at the end, what it was worth. */
function Entry({ side, place, shown, scored, same, roll }: {
  side: BoardSide;
  place: number;
  /** The car has arrived. */
  shown: boolean;
  scored: boolean;
  same: boolean;
  /** Drive it in, rather than just having it there. */
  roll: boolean;
}) {
  const right = side.slot === 2;
  const cell = side.cells?.[place];
  const driver = shown ? cell?.driver : undefined;
  const name = driver?.lastName ?? (side.sealed ? (side.locked ? "Sealed" : "Choosing") : shown ? "No pick" : "");
  const drive = (delay: number) => ({ initial: roll ? { opacity: 0, y: "130%" } : false, animate: { opacity: 1, y: "0%" }, transition: { delay, duration: 0.6, ease: CUT } }) as const;

  return (
    <div
      className={cx(
        "relative row-start-1 flex min-h-0 min-w-0 items-stretch gap-2 px-1 lg:row-start-2 lg:flex-col lg:items-center lg:gap-[0.8svh] lg:px-0",
        right ? "col-start-3 lg:col-start-2" : "col-start-1 flex-row-reverse",
      )}
    >
      <span className="relative w-9 shrink-0 overflow-hidden min-[26rem]:w-11 lg:w-full lg:flex-1">
        {!same && <GridBox className="inset-x-0 h-[14%] min-h-3 border-3 border-chalk/55 lg:inset-x-[8%]" />}
        {driver ? (
          <motion.span className="absolute inset-x-0 inset-y-1 lg:inset-y-[3%]" {...drive(right ? 0.12 : 0)}>
            <Car src={cell?.photo} colour={cell?.team?.colour} className="size-full" />
          </motion.span>
        ) : (
          side.sealed && side.locked && <LockIcon className="absolute inset-0 m-auto size-6 opacity-70" />
        )}
      </span>
      <div className={cx("flex min-w-0 flex-1 flex-col justify-center lg:w-full lg:flex-none lg:items-center lg:text-center", !right && "items-end text-right")}>
        <span aria-hidden className={cx("mb-1 h-1 w-6 rounded-full max-lg:hidden", BAR[side.slot])} />
        <p aria-hidden className={cx("big w-full truncate text-lg min-[26rem]:text-xl lg:min-h-[1.2em] lg:text-[clamp(1rem,1.5vw,2.5rem)]", !driver && !same && "text-chalk-soft")}>{name}</p>
        <p className="sr-only">
          {(shown || side.sealed) && <>{side.name}: {driver ? `${driver.firstName} ${driver.lastName}${scored && cell?.outcome ? `, ${spokenOutcome(cell)}` : ""}` : side.sealed ? "not shown" : "no pick"}</>}
        </p>
        <p aria-hidden className="flex min-h-6 max-w-full items-center text-sm lg:min-h-7 lg:text-base min-[100rem]:text-xl">
          {scored && driver && (
            <motion.span
              className="inline-flex max-w-full"
              initial={roll ? { opacity: 0, scale: 1.4 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 + place * 0.08, duration: 0.35, ease: CUT }}
            >
              <Points outcome={cell?.outcome} points={cell?.points} onPaint={same} />
            </motion.span>
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * Both starting grids on the road. A phone runs the places down the screen and a wide screen runs
 * them across; either way player 1 is on the left of each place and player 2 on the right.
 */
function Grids({ size, sides, shown, scored, sameAt, roll, stage }: {
  size: number;
  sides: [BoardSide, BoardSide];
  /** How many places have arrived, counting up from last place. */
  shown: number;
  scored: boolean;
  sameAt: (i: number) => boolean;
  roll: boolean;
  stage?: boolean;
}) {
  return (
    <ol
      style={{ "--size": size } as CSSProperties}
      className={cx(
        "flex flex-1 flex-col gap-1 px-2 lg:min-h-0 lg:grid lg:grid-cols-[repeat(var(--size),minmax(0,1fr))] lg:grid-rows-[minmax(0,1fr)] lg:gap-[1vw] lg:px-8",
        stage && "min-h-0",
        size === 3 && "lg:mx-auto lg:w-4/5",
      )}
    >
      {Array.from({ length: size }, (_, i) => {
        const arrived = i >= size - shown;
        const same = arrived && sameAt(i);
        return (
          <li
            key={i}
            style={{ "--drop": i } as CSSProperties}
            className={cx(
              "relative grid flex-1 basis-0 grid-cols-[minmax(0,1fr)_2.25rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] rounded-xl lg:mt-[calc(var(--drop)*1.6svh)] lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-1 lg:pt-1 lg:pb-2",
              stage ? "min-h-0" : "min-h-[5.5rem]",
              same && "text-night",
            )}
          >
            {same && (
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-xl bg-chalk"
                initial={roll ? { opacity: 0, scaleY: 0.1 } : false}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{ delay: 0.55, duration: 0.35, ease: CUT }}
              />
            )}
            <p className="relative col-start-2 row-start-1 flex items-center justify-center gap-3 lg:col-span-2 lg:col-start-1">
              <span aria-hidden className="big tabular text-3xl font-[800] [font-stretch:80%] lg:text-[clamp(2.5rem,8svh,7rem)] lg:leading-none">
                {i + 1}
              </span>
              <span className="sr-only">Position {i + 1}{same ? ", same pick" : ""}</span>
              {same && <span aria-hidden className="text-lg font-medium max-lg:hidden min-[100rem]:text-2xl">Same pick</span>}
            </p>
            {sides.map((side) => (
              <Entry key={side.slot} side={side} place={i} shown={arrived && !side.sealed} scored={scored} same={same} roll={roll} />
            ))}
          </li>
        );
      })}
    </ol>
  );
}

/** Two sets of picks, place by place: first as a title sequence, then as one calm comparison. */
export function RevealBoard({ title, size, sides, seenKey, replay = false, next, replayHref }: RevealBoardProps) {
  const waiting = sides.some((s) => s.sealed);
  const empty = sides.every((s) => s.missed);
  // With a side sealed or both missed there is nothing to play: the board is simply there.
  const settled = waiting || empty;
  const reveal = useReveal(seenKey, size, replay, !settled);
  const stage = useStage(reveal, settled, 2400);
  const done = settled || reveal.done;
  const count = settled ? size : reveal.shown;
  const other = sides.find((s) => s.sealed);
  const board = useLockedFocus();

  const [first, second] = sides.map((s) => s.cells);
  // Every car is ready before it drives in. A sealed side has no cells, so nothing of it is fetched.
  const photos = [first, second].flatMap((cells) => cells?.flatMap((c) => c.photo ?? []) ?? []).join(" ");
  useEffect(() => {
    photos.split(" ").filter(Boolean).forEach((src) => (new window.Image().src = src));
  }, [photos]);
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

  const scores = (total: boolean) =>
    [0, 1].map((at) => {
      const side = sides[at];
      return {
        name: side.name,
        slot: side.slot,
        total: total && !waiting && !side.missed ? side.total : null,
        note: side.sealed ? (
          <>
            {side.locked && <LockIcon />}
            {side.locked ? "Locked" : "Not locked yet"}
          </>
        ) : side.missed ? "No pick, 0 points" : "",
      };
    }) as [ScoreSide, ScoreSide];
  const line = "title flex min-h-8 items-center justify-center text-xl wrap-break-word lg:text-[clamp(1.75rem,3vw,4rem)]";
  const sealedLine = other && (other.locked ? `${other.name}'s picks are sealed` : `${other.name} is still choosing`);

  return (
    <>
      <Stage open={stage.open} onSkip={stage.skip} title={title} announce={latest} finalFocus={board}>
        <Scores sides={scores(done)}>
          <p className={line}>{done ? headline : ""}</p>
        </Scores>
        <div className="flex min-h-0 flex-1 flex-col pt-2 lg:pt-[2svh]">
          <Grids size={size} sides={sides} shown={count} scored={done} sameAt={sameAt} roll stage />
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
        <Scores sides={scores(stage.landed && done)}>
          <p className={line}>{stage.landed && done ? headline : ""}</p>
          {sealedLine && <p className="text-chalk-soft lg:text-lg">{sealedLine}</p>}
        </Scores>
        {!empty && (
          <div className="flex flex-1 flex-col pt-3 lg:min-h-0 lg:pt-[2svh]">
            <Grids size={size} sides={sides} shown={stage.landed ? size : 0} scored={done} sameAt={(i) => !waiting && sameAt(i)} roll={false} />
          </div>
        )}
      </div>

      <BottomBar note={replayHref && !empty ? done && <TextLink href={replayHref}>Play the reveal again</TextLink> : undefined}>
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
