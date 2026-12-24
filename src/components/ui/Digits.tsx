import { cx } from "./cx";

/**
 * Big Shoulders has no tabular figures, so each digit gets an equal cell.
 * Use it for any display-face number that changes, such as a score.
 */
export function Digits({ value }: { value: string | number }) {
  return [...String(value)].map((char, i) => (
    <span key={i} className={cx("inline-block text-center", /[\d-]/.test(char) && "w-[0.52em]", char === ":" && "w-[0.28em]")}>
      {char}
    </span>
  ));
}
