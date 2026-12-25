import type { GapPoint } from "@/components/season/stats";

/** Both running totals over the year. The space on the right is the season still to come. */
export function SeasonLines({ points, rounds, names }: { points: GapPoint[]; rounds: number; names: [string, string] }) {
  const last = points.at(-1);
  if (!last) return <p>The lines start after the first race.</p>;
  const W = 400, H = 110, top = Math.max(last.left, last.right, 1);
  const x = (round: number) => (round / Math.max(rounds, 1)) * W;
  const y = (value: number) => H - 4 - (value / top) * (H - 14);
  const path = (side: "left" | "right") => `M0 ${y(0)} ${points.map((p) => `L${x(p.round).toFixed(1)} ${y(p[side]).toFixed(1)}`).join(" ")}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={`After round ${last.round}: ${names[0]} ${last.left}, ${names[1]} ${last.right}`}>
      <path d={`M0 ${H - 4}H${W}`} stroke="var(--color-pit-deep)" strokeWidth="2" />
      <path d={path("right")} fill="none" stroke="var(--color-amir)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path("left")} fill="none" stroke="var(--color-parsa)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last.round)} cy={y(last.right)} r="6" fill="var(--color-amir)" />
      <circle cx={x(last.round)} cy={y(last.left)} r="6" fill="var(--color-parsa)" />
    </svg>
  );
}
