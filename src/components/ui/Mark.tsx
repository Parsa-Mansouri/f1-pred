import { cx } from "./cx";

/** One "2" is a corner: round the bend, across the road, down the straight. Two players, two lines. */
export const TWO = "M5 17a13 13 0 0 1 26 0c0 12-26 17-26 31h27";
export const P = "M5 51V7h12a12.5 12.5 0 0 1 0 25H5";

/** P22: the last place on a grid of 22, and one racing line for each player. */
export function Mark({ className, title = "P22", light = false }: { className?: string; title?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 112 56" role="img" aria-label={title} className={cx("fill-none [stroke-linejoin:round]", className)} strokeWidth="9">
      <path d={P} stroke="currentColor" />
      <path d={TWO} transform="translate(37 0)" className={light ? "stroke-parsa-ink" : "stroke-parsa"} />
      <path d={TWO} transform="translate(75 0)" className={light ? "stroke-amir-ink" : "stroke-amir"} />
    </svg>
  );
}
