import { cx } from "@/components/ui/cx";
import { changeWords, type Change } from "./facts";

/** Places won or lost in words, so it reads without relying on colour. */
export function ChangeChip({ change }: { change: Change }) {
  const short =
    change.kind === "moved"
      ? change.places === 0
        ? "Held"
        : `${change.places > 0 ? "Won" : "Lost"} ${Math.abs(change.places)}`
      : change.kind === "out"
        ? change.label === "Did not start" ? "No start" : change.label === "Not classified" ? "Unclassed" : change.label === "Disqualified" ? "DSQ" : "Retired"
        : "Not published";

  return (
    <span
      className={cx(
        "tabular inline-flex min-h-7 max-w-full items-center justify-center rounded-full px-2.5 text-center text-sm font-medium leading-tight whitespace-nowrap",
        change.kind === "moved" && change.places < 0 && "bg-flop/15 text-flop",
        change.kind === "moved" && change.places > 0 && "bg-surprise/15 text-surprise",
        change.kind === "moved" && change.places === 0 && "bg-chalk/10 text-chalk",
        change.kind === "out" && "bg-chalk text-night",
        change.kind === "missing" && "px-0 whitespace-normal text-chalk-soft",
      )}
    >
      <span aria-hidden>{short}</span>
      <span className="sr-only">{changeWords(change)}</span>
    </span>
  );
}
