import { useId } from "react";
import { inkOf, sideShapes, type CarDesign } from "@/lib/cars/design";

const flip = (y: number) => 1.2 - y;
const line = (points: number[][]) => `M${points.map(([x, y]) => `${x} ${flip(y).toFixed(3)}`).join("L")}Z`;
const BODY = line([[2.94, 0.28], [2.8, 0.34], [1.8, 0.6], [1, 0.68], [0.1, 0.73], [-0.12, 0.8], [-0.2, 0.98], [-0.5, 0.97], [-1, 0.79], [-1.6, 0.66], [-2.05, 0.58], [-2.1, 0.93], [-2.45, 0.93], [-2.42, 0.5], [-2.1, 0.32], [-1.9, 0.12], [1.1, 0.12], [1.3, 0.3], [2.2, 0.3], [2.4, 0.14], [2.9, 0.14]]);

/** A small side view of a design, for telling them apart at a glance. */
export function CarPicture({ design, className }: { design: Pick<CarDesign, "main" | "second" | "accent" | "pattern">; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="-2.95 0 6 1.24" className={className}>
      <defs>
        <clipPath id={`${id}b`}><path d={BODY} /></clipPath>
        <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="1.1" x2="-1.5" y1="0" y2="0">
          <stop stopColor={design.main} /><stop offset="1" stopColor={design.second} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}b)`}>
        <path d="M-3 0h6v1.3h-6z" fill={design.pattern === "fade" ? `url(#${id}f)` : design.main} />
        {sideShapes(design.pattern).map((s, i) => <path key={i} d={line(s.points)} fill={inkOf(design, s.tone)} />)}
      </g>
      <path d={BODY} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.025" />
      {[1.7, -1.7].map((x) => (
        <g key={x}><circle cx={x} cy="0.84" r="0.37" fill="#0a0d11" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.025" /><circle cx={x} cy="0.84" r="0.17" fill={design.accent} /></g>
      ))}
    </svg>
  );
}
