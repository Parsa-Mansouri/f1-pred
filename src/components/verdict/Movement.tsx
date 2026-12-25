import { cx } from "@/components/ui/cx";
import { changeWords, type Car } from "./facts";

/** Where a position sits on the track: the front on the left, the back of the field on the right. */
export const along = (position: number, field: number) => `${((position - 1) / Math.max(1, field - 1)) * 100}%`;

/** The field has at least as many places as anything drawn on it. */
export const fieldOf = (cars: Car[]) =>
  Math.max(cars.length, ...cars.flatMap((c) => [c.result?.grid ?? 0, c.result?.position ?? 0]));

/**
 * One car's race as a picture: a ring where it started, a dot where it finished, and the ground
 * between them in the colour of a loss or a gain. A car that went out keeps only its ring.
 * The words beside it say the same, so this is hidden from screen readers.
 */
export function Movement({ car, field, className }: { car: Car; field: number; className?: string }) {
  const grid = car.result?.grid || null;
  const finish = car.change.kind === "out" ? null : (car.result?.position ?? null);
  const moved = grid !== null && finish !== null ? grid - finish : 0;
  const tone = moved < 0 ? "bg-flop" : moved > 0 ? "bg-surprise" : "bg-chalk";
  return (
    <span aria-hidden className={cx("block px-1.5", className)}>
      <span className="relative block h-4">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-chalk/12" />
        {moved !== 0 && grid !== null && finish !== null && (
          <span
            className={cx("absolute top-1/2 h-1 -translate-y-1/2", tone)}
            style={{ left: along(Math.min(grid, finish), field), width: along(Math.abs(moved) + 1, field) }}
          />
        )}
        {grid !== null && (
          <span
            className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-chalk-soft bg-night"
            style={{ left: along(grid, field) }}
          />
        )}
        {finish !== null && (
          <span className={cx("absolute top-1/2 size-3 -translate-1/2 rounded-full", tone)} style={{ left: along(finish, field) }} />
        )}
      </span>
    </span>
  );
}

/** "P6 to P8. Lost 2 places", and the honest version when something is missing. */
export function movementWords(car: Car): string {
  const grid = car.result?.grid ? `P${car.result.grid}` : null;
  if (car.change.kind === "out") return grid ? `Started ${grid}. ${car.change.label}` : car.change.label;
  const finish = car.result?.position ? `P${car.result.position}` : null;
  if (car.change.kind === "missing") {
    return finish ? `Finished ${finish}. Grid not published` : "Result not published";
  }
  return `${grid} to ${finish}. ${changeWords(car.change)}`;
}
