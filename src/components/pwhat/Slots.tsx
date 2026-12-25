import { Car, GridBox } from "@/components/reveal/road";
import { cx } from "@/components/ui/cx";
import type { Constructor, Driver } from "@/lib/types";

export interface Slot {
  rollNo: 1 | 2 | 3;
  position: number | null;
  driver?: Driver;
  team?: Constructor;
  /** The chosen car from above. */
  src?: string | null;
  state: "waiting" | "current" | "sending" | "done" | "missed";
}

/** The three rolls as three grid boxes on the road: the place painted, your car in it. */
export function Slots({ slots, plateRef }: {
  slots: Slot[];
  /** Hands out each filled answer, so it can travel in from the pad. */
  plateRef?: (rollNo: number, node: HTMLElement | null) => void;
}) {
  return (
    <ol className="mt-5 grid grid-cols-3 gap-2 px-3 lg:mt-[2svh] lg:min-h-0 lg:flex-1 lg:gap-[3vw] lg:px-[8vw]">
      {slots.map((slot, i) => (
        <li key={slot.rollNo} className={cx("flex min-w-0 flex-col items-center text-center lg:min-h-0", i === 1 && "mt-3 lg:mt-[2.5svh]", i === 2 && "mt-6 lg:mt-[5svh]")}>
          <div className="relative flex w-full flex-col items-center pt-4 lg:min-h-0 lg:flex-1 lg:pt-[2.5svh]">
            <GridBox className="inset-x-[4%] h-8 border-3 border-chalk/70 lg:h-[12%] lg:border-[6px] lg:border-b-0" />
            <p className={cx("big tabular text-[min(13vw,4.5rem)] leading-none font-[800] [font-stretch:80%] lg:text-[min(11vw,23svh)]", slot.position === null && "text-chalk/40")}>
              {slot.position === null ? (
                <>
                  <span aria-hidden>P?</span>
                  <span className="sr-only">Position not rolled yet</span>
                </>
              ) : (
                `P${slot.position}`
              )}
            </p>
            <span className="mt-2 flex h-[clamp(4rem,17svh,12rem)] w-full items-center justify-center lg:h-auto lg:min-h-0 lg:flex-1">
              {slot.driver && <Car key={slot.driver.id} src={slot.src} colour={slot.team?.colour} className="roll-in size-full" />}
            </span>
          </div>
          <div ref={slot.driver ? (node) => plateRef?.(slot.rollNo, node) : undefined} className="relative z-10 w-full pt-2">
            <p className={cx("truncate leading-6 lg:text-[clamp(1.25rem,1.8vw,2.75rem)] lg:leading-tight", slot.driver ? "font-semibold [font-stretch:85%]" : "text-chalk-soft")}>
              {slot.driver ? slot.driver.lastName : slot.state === "missed" ? "Missed" : "Not yet"}
            </p>
            <p className="text-sm text-chalk-soft lg:text-base">Roll {slot.rollNo}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
