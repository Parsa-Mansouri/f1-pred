import { cx } from "@/components/ui/cx";
import type { Constructor, Driver } from "@/lib/types";

export interface Slot {
  rollNo: 1 | 2 | 3;
  position: number | null;
  driver?: Driver;
  team?: Constructor;
  state: "waiting" | "current" | "sending" | "done" | "missed";
}

/** The three rolls, each led by its position. Every state is the same height. */
export function Slots({ slots, plateRef }: {
  slots: Slot[];
  /** Hands out each filled answer, so it can travel in from the pad. */
  plateRef?: (rollNo: number, node: HTMLElement | null) => void;
}) {
  return (
    <ol className="grid grid-cols-3 gap-3 lg:gap-8">
      {slots.map((slot) => (
        <li key={slot.rollNo} className="min-w-0">
          <p className="truncate text-sm text-chalk-soft lg:text-base">Roll {slot.rollNo}</p>
          <p className={cx("big tabular py-1 text-[min(14vw,3.5rem)] leading-none lg:text-[clamp(4rem,7vw,10rem)]", slot.position === null && "text-rule")}>
            {slot.position === null ? (
              <>
                <span aria-hidden>P?</span>
                <span className="sr-only">Position not rolled yet</span>
              </>
            ) : (
              `P${slot.position}`
            )}
          </p>
          <div ref={slot.driver ? (node) => plateRef?.(slot.rollNo, node) : undefined} className="relative z-10">
            <span aria-hidden className="block h-1 w-full rounded-full" style={{ background: slot.driver ? (slot.team?.colour ?? "var(--color-rule)") : "var(--color-lift-2)" }} />
            <p className={cx("truncate pt-1.5 leading-6 lg:text-2xl lg:leading-8", slot.driver ? "font-medium" : "text-chalk-soft")}>
              {slot.driver ? slot.driver.lastName : slot.state === "missed" ? "Missed" : "Not yet"}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
