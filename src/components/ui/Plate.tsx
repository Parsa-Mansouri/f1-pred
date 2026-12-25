import type { Constructor, Driver } from "@/lib/types";
import { cx } from "./cx";
import { LockIcon } from "./icons";

export type PlateState = "filled" | "empty" | "sealed" | "disabled" | "hit" | "near" | "miss";
export type PlateSize = "sm" | "md" | "lg";

export interface PlateProps {
  /** Finishing place or slot number. Leave out for single-target picks such as a flop. */
  position?: number;
  driver?: Pick<Driver, "code" | "firstName" | "lastName"> | null;
  /** The driver's team, or the target itself when `driver` is absent. */
  team?: Pick<Constructor, "name" | "shortName" | "colour"> | null;
  /** Defaults to filled when there is a driver or team, otherwise empty. */
  state?: PlateState;
  size?: PlateSize;
  showName?: boolean;
  /** Shown at the right edge of hit, near and miss plates. */
  points?: number;
  /** Makes the plate a button. */
  onPress?: () => void;
  className?: string;
}

const HEIGHT: Record<PlateSize, string> = { sm: "h-11", md: "h-12", lg: "h-16" };
const CODE: Record<PlateSize, string> = { sm: "text-xl", md: "text-2xl", lg: "text-4xl" };

const SURFACE: Record<PlateState, string> = {
  filled: "bg-lift text-chalk shadow-[inset_0_0_0_1px_var(--color-rule)]",
  empty: "bg-lift-2 text-chalk-soft shadow-[inset_0_2px_3px_rgb(20_22_31/0.14)]",
  sealed:
    "bg-[repeating-linear-gradient(135deg,var(--color-lift-2)_0_6px,var(--color-night)_6px_12px)] text-chalk shadow-[inset_0_0_0_1px_var(--color-rule)]",
  disabled: "bg-lift-2 text-chalk-soft",
  hit: "bg-chalk text-night",
  near: "bg-lift text-chalk shadow-[inset_0_0_0_3px_var(--color-chalk)]",
  miss: "bg-night text-chalk-soft shadow-[inset_0_0_0_1px_var(--color-rule)]",
};

const OUTCOME: Partial<Record<PlateState, string>> = { hit: "exact", near: "close", miss: "missed" };

/** One slot-in plate on the pit board. Screen readers get a full sentence, never the code. */
export function Plate({
  position,
  driver,
  team,
  state = driver || team ? "filled" : "empty",
  size = "md",
  showName = true,
  points,
  onPress,
  className,
}: PlateProps) {
  const hidden = state === "sealed";
  const vacant = state === "empty";
  const scored = OUTCOME[state] !== undefined;

  const spoken = [
    position !== undefined && `Position ${position}`,
    hidden
      ? "locked, hidden"
      : vacant
        ? "empty"
        : driver
          ? `${driver.firstName} ${driver.lastName}${team ? `, ${team.name}` : ""}`
          : team?.name,
    state === "disabled" && "unavailable",
    OUTCOME[state],
    scored && points !== undefined && `${points} ${points === 1 ? "point" : "points"}`,
  ]
    .filter(Boolean)
    .join(", ");

  const face = (
    <span aria-hidden className="flex size-full min-w-0 items-center gap-2 px-2">
      {position !== undefined && (
        <span className={cx("display w-[1.4em] shrink-0 text-center", CODE[size])}>{position}</span>
      )}
      {hidden ? (
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
          <LockIcon />
          <span className="truncate">Locked</span>
        </span>
      ) : vacant ? (
        <span className="truncate text-sm">{onPress ? "Choose" : "Empty"}</span>
      ) : (
        <>
          <span
            className="h-[62%] w-1.5 shrink-0 rounded-full"
            style={{ background: team?.colour ?? "var(--color-rule)" }}
          />
          <span className={cx("display shrink-0", CODE[size], !driver && "min-w-0 shrink! truncate")}>
            {driver ? driver.code : team?.shortName}
          </span>
          {showName && (
            <span className={cx("min-w-0 truncate text-sm", !driver && "shrink-[999]", state === "hit" ? "text-white" : "text-chalk-soft")}>
              {driver ? driver.lastName : "Both cars"}
            </span>
          )}
        </>
      )}
      {scored && points !== undefined && (
        <span className={cx("display ml-auto shrink-0 pl-1", CODE[size])}>{points > 0 ? `+${points}` : points}</span>
      )}
    </span>
  );

  const shell = cx(
    "rounded-plate block w-full min-w-0 overflow-hidden text-left",
    HEIGHT[size],
    SURFACE[state],
    className,
  );

  return onPress ? (
    <button
      type="button"
      className={cx(shell, "ease-out-strong transition-transform duration-100 active:scale-[0.98] disabled:active:scale-100")}
      disabled={state === "disabled"}
      onClick={onPress}
    >
      {face}
      <span className="sr-only">{spoken}</span>
    </button>
  ) : (
    <span className={shell}>
      {face}
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
