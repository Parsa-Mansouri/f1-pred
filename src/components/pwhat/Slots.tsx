import { Plate } from "@/components/ui/Plate";
import type { Constructor, Driver } from "@/lib/types";

export interface Slot {
  rollNo: 1 | 2 | 3;
  position: number | null;
  driver?: Driver;
  team?: Constructor;
  state: "waiting" | "current" | "sending" | "done" | "missed";
}

/** Three slots on the board, one per roll. Every state is the same height. */
export function Slots({ slots, plateRef }: {
  slots: Slot[];
  /** Hands out each filled plate, so it can travel in from the pad. */
  plateRef?: (rollNo: number, node: HTMLElement | null) => void;
}) {
  return (
    <ol className="grid grid-cols-3 gap-1.5 px-4">
      {slots.map((slot) => (
        <li key={slot.rollNo} className="min-w-0">
          <p className="flex h-6 items-center justify-between gap-1">
            <span className="truncate text-sm text-chalk-soft">Roll {slot.rollNo}</span>
            <span className="display pr-1 text-2xl leading-none">{slot.position === null ? "" : `P${slot.position}`}</span>
          </p>
          {slot.driver ? (
            <div ref={(node) => plateRef?.(slot.rollNo, node)} className="relative z-10">
              <Plate driver={slot.driver} team={slot.team} size="sm" showName={false} />
            </div>
          ) : (
            <span
              className={
                slot.state === "current"
                  ? "rounded-plate grid h-11 place-items-center bg-lift text-sm font-semibold shadow-[inset_0_0_0_2px_var(--color-chalk)]"
                  : "rounded-plate grid h-11 place-items-center bg-lift-2 text-sm text-chalk-soft shadow-[inset_0_2px_3px_rgb(20_22_31/0.14)]"
              }
            >
              {slot.state === "missed" ? "Missed" : slot.state === "current" ? "Now" : "Empty"}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
