import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Category, Player } from "@/lib/types";

export interface Named {
  name: string;
  /** Team colour. */
  colour?: string;
}

export interface Mark {
  player: Player;
  locked: boolean;
  /** Null until every line in the category has been decided. */
  points: number | null;
  closed: boolean;
  /** The session has a result, so a missing score is waiting on a vote or a ruling. */
  ran: boolean;
}

export interface Pick {
  category: Category;
  href: string;
  voided: boolean;
  marks: Mark[];
  /** What the link does, in a few words. */
  cta: string;
}

/** Where each player stands on one pick: a dot, a name, and locked, missed or the points. */
function Marks({ pick, className }: { pick: Pick; className?: string }) {
  if (pick.voided) return <span className={cx("block text-chalk-soft", className)}>Cancelled, nobody scores</span>;
  return (
    <span className={cx("flex flex-col gap-1", className)}>
      {pick.marks.map(({ player, locked, points, closed, ran }) => (
        <span key={player.id} className="flex items-center gap-2">
          <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} />
          <span className="min-w-0 truncate">{player.name}</span>
          <span className={cx("tabular ml-auto flex shrink-0 items-center gap-1.5 pl-3", points === null && !locked && "text-chalk-soft")}>
            {points !== null ? (
              `${points} ${points === 1 ? "point" : "points"}`
            ) : locked && ran ? (
              "Pending"
            ) : locked ? (
              <>
                <LockIcon />
                Locked
              </>
            ) : closed ? (
              "Missed"
            ) : (
              "Not yet"
            )}
          </span>
        </span>
      ))}
    </span>
  );
}

const PRESS = "group ease-out-strong transition-[transform,filter] duration-150 active:scale-[0.99]";
const CTA = "font-medium underline decoration-current/30 underline-offset-4 group-hover:decoration-current";

/** A top list: its own picture on the left, both players and the way in on the right. */
function ListLink({ pick, caption, children }: { pick: Pick; caption: string; children: ReactNode }) {
  return (
    <Link href={pick.href} className={cx(PRESS, "grid gap-6 rounded-2xl lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:items-end lg:gap-16")}>
      <span className="block min-w-0">
        <span className="mb-4 block text-sm text-chalk-soft">{caption}</span>
        {children}
      </span>
      <span className="block">
        <span className={cx("big block text-2xl", pick.voided && "text-chalk-soft line-through")}>{CATEGORY_LABEL[pick.category]}</span>
        <Marks pick={pick} className="mt-3" />
        <span className={cx(CTA, "mt-2 flex min-h-11 items-center")}>{pick.cta}</span>
      </span>
    </Link>
  );
}

const Stripe = ({ colour }: { colour?: string }) => (
  <span aria-hidden className="block h-1 w-8 rounded-full" style={{ background: colour ?? "var(--color-rule)" }} />
);

/** The sprint is a short race for three: a podium. */
export function Podium({ pick, caption, slots }: { pick: Pick; caption: string; slots: (Named | null)[] }) {
  return (
    <ListLink pick={pick} caption={caption}>
      <span className="grid max-w-2xl grid-cols-3 items-end gap-1.5 min-[120rem]:max-w-5xl">
        {[1, 0, 2].map((i) => (
          <span key={i} className="flex min-w-0 flex-col items-center gap-2">
            <Stripe colour={slots[i]?.colour} />
            <span className={cx("max-w-full truncate text-center text-sm font-medium sm:text-base", !slots[i] && "text-chalk-soft")}>
              <span className="sr-only">Place {i + 1}: </span>
              {slots[i]?.name ?? "Empty"}
            </span>
            <span
              aria-hidden
              className={cx(
                "big tabular flex w-full justify-center rounded-t-2xl bg-lift-2 pt-2 text-4xl lg:text-5xl",
                ["h-28 lg:h-36 min-[120rem]:h-48", "h-20 lg:h-28 min-[120rem]:h-36", "h-14 lg:h-20 min-[120rem]:h-28"][i],
              )}
            >
              {i + 1}
            </span>
          </span>
        ))}
      </span>
    </ListLink>
  );
}

/** Qualifying sets the grid, so it is drawn as one: five boxes, staggered. */
export function StartingGrid({ pick, caption, slots }: { pick: Pick; caption: string; slots: (Named | null)[] }) {
  return (
    <ListLink pick={pick} caption={caption}>
      <span className="grid max-w-4xl min-[120rem]:max-w-none grid-cols-2 gap-x-6 gap-y-3 pb-5 lg:grid-cols-5 lg:gap-x-3 lg:pb-10">
        {slots.map((slot, i) => (
          <span
            key={i}
            className={cx(
              "flex h-24 min-[120rem]:h-36 min-w-0 flex-col items-center gap-1.5 rounded-t-lg border-x-2 border-t-2 border-white/45 px-1 pt-2",
              i % 2 === 1 && "translate-y-5 lg:translate-y-10",
            )}
          >
            <span className="big tabular text-2xl" aria-hidden>{i + 1}</span>
            <span className={cx("max-w-full truncate font-medium", !slot && "text-chalk-soft")}>
              <span className="sr-only">Place {i + 1}: </span>
              {slot?.name ?? "Empty"}
            </span>
            <Stripe colour={slot?.colour} />
          </span>
        ))}
      </span>
    </ListLink>
  );
}

const TILE = cx(PRESS, "flex min-w-0 flex-col rounded-2xl bg-lift p-5 hover:brightness-115 lg:p-6");

function Tile({ pick, className, title, children }: { pick: Pick; className?: string; title?: string; children: ReactNode }) {
  return (
    <Link href={pick.href} className={cx(TILE, className)}>
      <span className={cx("big text-xl lg:text-2xl", title, pick.voided && "text-chalk-soft line-through")}>{CATEGORY_LABEL[pick.category]}</span>
      {children}
      <Marks pick={pick} className="mt-auto w-full max-w-sm pt-5" />
      <span className={cx(CTA, "mt-2 flex min-h-6 items-end")}>{pick.cta}</span>
    </Link>
  );
}

export interface RaceTiles {
  top: { pick: Pick; caption: string; slots: (Named | null)[] };
  pwhat: { pick: Pick; positions: (number | null)[] };
  flop: { pick: Pick; caption: string; who: Named | null };
  surprise: { pick: Pick; caption: string; who: Named | null };
  bold: { pick: Pick; caption: string; text: string | null };
}

const Who = ({ caption, who }: { caption: string; who: Named | null }) => (
  <span className="mt-4 block min-w-0">
    <span className="block text-sm text-chalk-soft">{caption}</span>
    <span className={cx("big mt-1 block text-3xl wrap-break-word", !who && "text-chalk-soft")}>{who?.name ?? "Nobody yet"}</span>
    <span className="mt-2 block"><Stripe colour={who?.colour} /></span>
  </span>
);

/** Six calls hang on the race, so each has its own shape: a tower, three numbers, two names and a sentence. */
export function RaceBoard({ top, pwhat, flop, surprise, bold }: RaceTiles) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      <Tile pick={top.pick} className="sm:col-span-2 lg:col-span-1 lg:row-span-2">
        <span className="mt-4 block text-sm text-chalk-soft">{top.caption}</span>
        <span className="mt-2 flex flex-col gap-1 lg:flex-1 lg:justify-evenly">
          {top.slots.map((slot, i) => (
            <span key={i} className="flex min-w-0 items-center gap-3">
              <span className="big tabular w-7 shrink-0 text-3xl lg:text-4xl">{i + 1}</span>
              <span aria-hidden className="h-7 w-1 shrink-0 rounded-full" style={{ background: slot?.colour ?? "var(--color-rule)" }} />
              <span className={cx("truncate text-lg", !slot && "text-chalk-soft")}>{slot?.name ?? "Empty"}</span>
            </span>
          ))}
        </span>
      </Tile>
      <Tile pick={pwhat.pick}>
        <span className="mt-4 flex gap-2">
          {pwhat.positions.map((position, i) => (
            <span key={i} className="big tabular grid size-16 place-items-center rounded-full bg-lift-2 text-2xl">
              {position ? `P${position}` : "?"}
            </span>
          ))}
        </span>
      </Tile>
      <Tile pick={flop.pick} title="text-flop">
        <Who caption={flop.caption} who={flop.who} />
      </Tile>
      <Tile pick={surprise.pick} title="text-surprise">
        <Who caption={surprise.caption} who={surprise.who} />
      </Tile>
      <Tile pick={bold.pick} className="sm:col-span-2 lg:col-span-3">
        <span className="mt-4 block text-sm text-chalk-soft">{bold.caption}</span>
        <span className={cx("big mt-1 block max-w-[34ch] text-2xl wrap-break-word lg:text-4xl", !bold.text && "text-chalk-soft")}>
          {bold.text ?? "Nothing written"}
        </span>
      </Tile>
    </div>
  );
}

