import { cx } from "./cx";

/** Each digit gets an equal cell, so a changing number never moves. Use it for scores and clocks. */
export function Digits({ value }: { value: string | number }) {
  return [...String(value)].map((char, i) => (
    <span key={i} className={cx("inline-block text-center", /[\d-]/.test(char) && "w-[var(--digit,0.6em)]", char === ":" && "w-[var(--colon,0.28em)]")}>
      {char}
    </span>
  ));
}
