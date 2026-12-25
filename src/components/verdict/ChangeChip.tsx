import { cx } from "@/components/ui/cx";
import { changeWords, type Change } from "./facts";

/** Places won or lost as words on a fill, so it reads without relying on colour. */
export function ChangeChip({ change, prefix }: { change: Change; prefix?: string }) {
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
        "rounded-plate inline-flex min-h-6 max-w-full items-center justify-center px-1.5 text-center text-xs font-bold leading-tight whitespace-nowrap tabular",
        change.kind === "moved" && change.places < 0 && "bg-flop text-white",
        change.kind === "moved" && change.places > 0 && "bg-surprise text-white",
        change.kind === "moved" && change.places === 0 && "bg-lift-2 text-chalk",
        change.kind === "out" && "bg-chalk text-night",
        change.kind === "missing" && "text-[0.625rem] font-semibold text-chalk-soft",
      )}
    >
      <span aria-hidden>{prefix ? `${prefix} ${short}` : short}</span>
      <span className="sr-only">{`${prefix ?? ""} ${changeWords(change)}`}</span>
    </span>
  );
}
