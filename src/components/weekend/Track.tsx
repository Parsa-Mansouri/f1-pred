import { placeFor } from "@/components/scene/places";
import outlines from "@/data/outlines.json";

/**
 * The circuit as the weekend's picture: one thin line, with a dot where the lap starts.
 * `road` paints it as a road on the asphalt: two white edges, a broken centre line and the start line across it.
 */
export function Track({ location, className, road = false }: { location: string; className?: string; road?: boolean }) {
  const place = placeFor(location);
  const { path, box, points } = outlines[place.track as keyof typeof outlines];
  const [, , width, height] = box.split(" ").map(Number);
  const [x, y] = points[0];
  // Across the road at the start, so square to the way the lap sets off.
  const [dx, dy] = [points[1][0] - x, points[1][1] - y];
  const half = Math.max(width, height) / 28 / Math.hypot(dx, dy);
  const line = { fill: "none", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" } as const;
  return (
    <svg viewBox={box} role="img" aria-label={`The ${place.name} circuit`} className={className} overflow="visible">
      {road ? (
        <>
          <path d={path} {...line} stroke="currentColor" className="stroke-[10px] lg:stroke-[clamp(1.25rem,2.6svh,2.25rem)]" />
          <path d={path} {...line} className="stroke-night stroke-[6px] lg:stroke-[clamp(0.875rem,1.9svh,1.75rem)]" />
          <path d={path} {...line} stroke="currentColor" strokeOpacity="0.5" strokeDasharray="6 10" className="stroke-2 max-lg:hidden" />
          <line x1={x + dy * half} y1={y - dx * half} x2={x - dy * half} y2={y + dx * half} {...line} stroke="currentColor" className="stroke-[4px] lg:stroke-[8px]" />
        </>
      ) : (
        <>
          <path d={path} {...line} stroke="currentColor" strokeWidth="2.5" />
          <circle cx={x} cy={y} r={Math.max(width, height) / 70} fill="currentColor" />
        </>
      )}
    </svg>
  );
}
