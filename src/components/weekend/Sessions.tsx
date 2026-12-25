import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { carPhoto } from "@/lib/cars/photos";
import { CATEGORY_LABEL } from "@/lib/labels";
import { TOP_LIST_SIZE } from "@/lib/scoring/score";
import type { Category, Player } from "@/lib/types";

export interface Named {
  name: string;
  /** Team colour. */
  colour?: string;
  /** The car or, for a team, both of them. */
  cars?: { team: string; number: number }[];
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
  href: Route;
  voided: boolean;
  marks: Mark[];
  /** The pick to make now: the one dark tile. */
  now: boolean;
  /** When it locks, or what the picture shows. */
  caption: ReactNode;
  /** The result once there is one, otherwise this player's own pick. */
  cars: Named[];
  /** For the bold prediction, and a flop or surprise that is no driver or team. */
  words?: string;
  /** This player's P-What positions, roll by roll. Null for a roll not made. */
  positions?: (string | null)[];
}

/** Where each player stands: locked, missed or the points. */
function Marks({ pick }: { pick: Pick }) {
  if (pick.voided) return <span className="relative block text-sm">Cancelled, nobody scores</span>;
  return (
    <span className="relative flex flex-col gap-0.5 text-sm min-[100rem]:text-base">
      {pick.marks.map(({ player, locked, points, closed, ran }) => (
        <span key={player.id} className={cx("flex items-center gap-1.5", points === null && !locked && "opacity-75")}>
          <span aria-hidden className={cx("size-2 shrink-0 rounded-full", player.slot === 1 ? "bg-parsa" : "bg-amir")} />
          <span className="min-w-0 truncate">{player.name}</span>
          <span className="tabular ml-auto flex shrink-0 items-center gap-1 pl-1 font-medium">
            {points !== null ? `${points} pts` : locked ? (ran ? "Pending" : <><LockIcon />Locked</>) : closed ? "Missed" : "Not yet"}
          </span>
        </span>
      ))}
    </span>
  );
}

/** The front line and two short sides of a box painted on the grid. */
const box = (now: boolean) => cx("border-3 border-b-0", now ? "border-chalk/80" : "border-chalk/35");

/** Three P-What positions, each in its own painted box. */
function Positions({ positions, now }: { positions: (string | null)[]; now: boolean }) {
  return (
    <span className="my-auto grid grid-cols-3 gap-[6%]">
      {[0, 1, 2].map((i) => (
        <span key={i} className={cx("big tabular grid h-10 min-w-0 place-items-center rounded-t-sm text-lg lg:h-[6.5svh] lg:text-[clamp(1.05rem,1.4vw,2.4rem)]", box(now))}>{positions[i]}</span>
      ))}
    </span>
  );
}

/** What an unfilled tile shows: the places painted on the road, waiting for this kind of pick. */
function Blank({ category, now }: { category: Category; now: boolean }) {
  const places = (TOP_LIST_SIZE as Partial<Record<Category, number>>)[category];
  if (places) {
    return (
      <span aria-hidden className="my-auto flex justify-center gap-[5%]">
        {Array.from({ length: places }, (_, i) => (
          <span key={i} style={{ marginTop: `${i * 0.55}rem` }} className={cx("h-5 w-[15%] rounded-t-sm lg:h-[4.5svh]", box(now))} />
        ))}
      </span>
    );
  }
  if (category === "pwhat") return <span aria-hidden className="my-auto block"><Positions positions={[]} now={now} /></span>;
  if (category === "bold") return <span aria-hidden className={cx("mx-[6%] my-auto block border-b-3", now ? "border-chalk/80" : "border-chalk/35")} />;
  return <span aria-hidden className={cx("mx-auto my-auto block h-6 w-4/5 rounded-t-sm lg:h-[5.5svh]", box(now))} />;
}

/** One pick as a tile in its team's colour, the same as the tiles it was chosen from. */
function Tile({ pick }: { pick: Pick }) {
  const [first, ...rest] = pick.cars, car = first?.cars?.[0];
  const src = car ? carPhoto("tile", car.team, car.number) : null;
  return (
    <Link
      href={pick.href}
      style={first?.colour && !pick.now ? { background: `color-mix(in oklab, ${first.colour} 26%, white)` } : undefined}
      className={cx(
        "group ease-out-strong relative flex min-h-44 min-w-0 min-[380px]:min-h-56 flex-col overflow-hidden rounded-xl p-3 transition-transform duration-150 active:scale-[0.98] lg:min-h-0 lg:rounded-2xl lg:p-[0.9vw]",
        pick.now ? "asphalt" : "bg-lift",
      )}
    >
      <span className={cx("title block text-base lg:text-[clamp(1.05rem,1.25vw,2rem)]", pick.voided && "line-through")}>{CATEGORY_LABEL[pick.category]}</span>
      <span className={cx("mt-1 block text-sm min-[100rem]:text-base", !pick.now && "text-chalk-soft")}>{pick.caption}</span>

      <span className="relative my-2 flex min-h-0 flex-1 flex-col justify-end">
        {pick.positions ? (
          <Positions positions={pick.positions} now={pick.now} />
        ) : pick.words ? (
          <span className="big my-auto line-clamp-4 text-xl wrap-break-word lg:text-[clamp(1.2rem,1.6vw,2.6rem)]">{pick.words}</span>
        ) : first ? (
          <>
            <span aria-hidden className="relative -mx-2 block min-h-16 flex-1">
              {src && <Image src={src} alt="" fill unoptimized className="ease-out-strong scale-106 object-contain transition-transform duration-300 lg:group-hover:scale-112 motion-reduce:transition-none" />}
            </span>
            <span className="big block truncate text-lg lg:text-[clamp(1.2rem,1.5vw,2.4rem)]">{rest.length > 0 && <span className="tabular mr-1.5">1</span>}{first.name}</span>
            {rest.length > 0 && (
              <span className="mt-0.5 grid grid-cols-2 gap-x-2 text-sm [font-stretch:85%] min-[100rem]:text-base">
                {rest.map((who, i) => <span key={who.name} className="truncate"><span className="tabular mr-1">{i + 2}</span>{who.name}</span>)}
              </span>
            )}
          </>
        ) : (
          <Blank category={pick.category} now={pick.now} />
        )}
      </span>

      <Marks pick={pick} />
    </Link>
  );
}

/** Every pick of the weekend, side by side. */
export function PickTiles({ picks }: { picks: Pick[] }) {
  return (
    <ul style={{ "--picks": picks.length } as React.CSSProperties} className="grid grid-cols-1 gap-1.5 px-2.5 min-[380px]:grid-cols-2 py-3 lg:h-[43svh] lg:min-h-72 lg:shrink-0 lg:grid-cols-[repeat(var(--picks),minmax(0,1fr))] lg:gap-[0.5vw] lg:px-6 lg:py-[2.2svh]">
      {picks.map((pick) => <li key={pick.category} className="grid min-w-0"><Tile pick={pick} /></li>)}
    </ul>
  );
}
