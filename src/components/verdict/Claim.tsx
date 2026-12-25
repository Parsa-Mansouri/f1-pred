import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Player, PickTarget, VoteTarget } from "@/lib/types";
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

const EVIDENCE = "inline-flex min-h-11 items-center self-start text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current";

export function evidenceHref(base: string, target: PickTarget | VoteTarget | null) {
  if (target?.type === "driver") return `${base}/evidence?driver=${target.driverId}`;
  if (target?.type === "team") return `${base}/evidence?team=${target.constructorId}&tab=teams`;
  return null;
}

/** Who someone named, with what happened to them in the race. */
export function Claim({ target, data, empty, lead }: {
  target: PickTarget | VoteTarget | null;
  data: ClaimData;
  /** Said when there is nobody to show: "No pick", or "Hidden". */
  empty?: string;
  /** The one agreed answer, drawn bigger. */
  lead?: boolean;
}) {
  const car = target?.type === "driver" ? data.cars.find((c) => c.driver.id === target.driverId) : undefined;
  const pair = target?.type === "team" ? teamCars(data.cars, target.constructorId) : [];
  const href = evidenceHref(data.base, target);
  const incident = car && data.incidentOf(car.driver.id);
  const title = cx("big wrap-break-word", lead ? "text-4xl lg:text-6xl" : "text-[1.6rem] sm:text-3xl lg:text-4xl");

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {car ? (
        <>
          <p className="truncate text-sm text-chalk-soft">{car.driver.firstName}</p>
          <p className={title}>{car.driver.lastName}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-chalk-soft">
            <span aria-hidden className="h-1.5 w-6 shrink-0 rounded-full" style={{ background: car.team.colour }} />
            <span className="min-w-0 truncate">{car.team.shortName}</span>
          </p>
          <Movement car={car} field={data.field} className="mt-4" />
          <p className={cx("mt-1", lead && "lg:text-lg")}>{movementWords(car)}</p>
          {incident && <p className="mt-1 text-sm wrap-break-word text-chalk-soft">{incident}</p>}
        </>
      ) : target ? (
        <>
          <p className="text-sm text-chalk-soft">{target.type === "team" ? "Both cars" : " "}</p>
          <p className={target.type === "other" ? "big text-xl wrap-break-word lg:text-2xl" : title}>{data.nameOf(target)}</p>
          {pair.map((c) => (
            <div key={c.driver.id} className="mt-3">
              <p className="text-sm">{c.driver.lastName}</p>
              <Movement car={c} field={data.field} className="mt-1" />
              <p className="text-sm text-chalk-soft">{movementWords(c)}</p>
            </div>
          ))}
          {target.type === "other" && <p className="mt-2 text-sm text-chalk-soft">Judged with the bold calls.</p>}
        </>
      ) : (
        <p className="big pt-5 text-2xl text-chalk-soft">{empty}</p>
      )}
      {href && <Link href={href} className={cx(EVIDENCE, "mt-auto")}>See the evidence</Link>}
    </div>
  );
}
