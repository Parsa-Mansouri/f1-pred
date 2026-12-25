import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Player, PickTarget, VoteTarget } from "@/lib/types";
import { CarPic, tint } from "./CarPic";
import { teamCars, type Car } from "./facts";
import { Movement, movementWords } from "./Movement";

export const playerFill = (player: Player) => (player.slot === 1 ? "bg-parsa" : "bg-amir");

export function PlayerName({ player, children, className }: { player: Player; children?: ReactNode; className?: string }) {
  return (
    <span className={cx("flex min-w-0 items-center gap-2", className)}>
      <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", playerFill(player))} />
      <span className="min-w-0 truncate">{player.name}</span>
      {children && <span className="shrink-0 text-chalk-soft">{children}</span>}
    </span>
  );
}

export interface ClaimData {
  cars: Car[];
  field: number;
  base: string;
  /** One line from race control for a driver, if there is one. */
  incidentOf: (driverId: string) => string | null;
  nameOf: (target: PickTarget | VoteTarget) => string;
}

const EVIDENCE = "inline-flex min-h-11 items-center text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current lg:text-base";

export function evidenceHref(base: string, target: PickTarget | VoteTarget | null) {
  if (target?.type === "driver") return `${base}/evidence?driver=${target.driverId}`;
  if (target?.type === "team") return `${base}/evidence?team=${target.constructorId}&tab=teams`;
  return null;
}

/**
 * Who someone named, with their car and what happened to it in the race. On the road it stands in a
 * painted grid box; on paper it is a tile in the team's colour, or bare where the surface already has one.
 */
export function Claim({ target, data, empty, look }: {
  target: PickTarget | VoteTarget | null;
  data: ClaimData;
  /** Said when there is nobody to show: "No pick", or "Hidden". */
  empty?: string;
  look: "road" | "tile" | "bare";
}) {
  const road = look === "road";
  const car = target?.type === "driver" ? data.cars.find((c) => c.driver.id === target.driverId) : undefined;
  const pair = target?.type === "team" ? teamCars(data.cars, target.constructorId) : [];
  const shown = car ? [car] : pair;
  const href = evidenceHref(data.base, target);
  const incident = car && data.incidentOf(car.driver.id);
  const size = road ? "text-[1.6rem] sm:text-4xl lg:text-[clamp(2.5rem,min(4.6vw,7svh),7rem)]" : "text-2xl lg:text-5xl";

  return (
    <div
      className={cx("flex min-w-0 flex-1 flex-col", road ? "items-center text-center" : look === "tile" && "rounded-2xl p-3 lg:p-6", look === "tile" && !shown.length && "bg-lift-2")}
      style={look === "tile" && shown[0] ? { background: tint(shown[0].team.colour) } : undefined}
    >
      <div className={cx("relative w-full", road && "max-w-[46rem] px-[4%] pt-3 lg:max-w-[min(56rem,62svh)] lg:pt-2")}>
        {/* The front of a painted grid box. */}
        {road && <span aria-hidden className="absolute inset-x-0 top-0 h-5 border-3 border-b-0 border-chalk/55 lg:h-10 lg:border-4 lg:border-b-0" />}
        {shown.length ? (
          <div className={cx("grid", pair.length > 1 && "grid-cols-2")}>
            {shown.map((c) => <CarPic key={c.driver.id} car={c} eager={road} />)}
          </div>
        ) : (
          <span aria-hidden className={cx("big grid aspect-[9/4] w-full place-items-center text-5xl lg:text-8xl", road ? "text-chalk/45" : "text-chalk/30")}>
            {target ? "" : "?"}
          </span>
        )}
      </div>
      {car && <p className="mt-1 max-w-full truncate text-sm text-chalk-soft lg:text-base">{car.driver.firstName}, {car.team.shortName}</p>}
      {target ? (
        <p className={cx("big max-w-full wrap-break-word", target.type === "other" ? "mt-2 text-xl lg:text-3xl" : size, !car && "mt-2")}>
          {car ? car.driver.lastName : data.nameOf(target)}
        </p>
      ) : (
        <p className="big mt-2 max-w-full text-xl text-chalk-soft lg:text-3xl">{empty}</p>
      )}
      {car && (
        <>
          <p className="mt-1 text-sm lg:text-lg">{movementWords(car)}</p>
          <Movement car={car} field={data.field} className="mt-2 w-full max-w-md" />
          {incident && <p className="mt-1 max-w-[40ch] text-sm wrap-break-word text-chalk-soft max-sm:hidden lg:[@media(height<60rem)]:hidden">{incident}</p>}
        </>
      )}
      {pair.length > 0 && (
        <ul className="mt-2 grid w-full gap-2 text-sm sm:grid-cols-2">
          {pair.map((c) => (
            <li key={c.driver.id} className="min-w-0">
              <span className="font-medium">{c.driver.lastName}</span>
              <span className="block text-chalk-soft">{movementWords(c)}</span>
            </li>
          ))}
        </ul>
      )}
      {target?.type === "other" && <p className="mt-2 text-sm text-chalk-soft">Judged with the bold calls.</p>}
      {href && <Link href={href} className={cx(EVIDENCE, "mt-auto", road ? "self-center" : "self-start")}>See the evidence</Link>}
    </div>
  );
}
