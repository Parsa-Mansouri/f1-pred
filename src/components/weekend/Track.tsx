import { placeFor } from "@/components/scene/places";
import outlines from "@/data/outlines.json";

/** The circuit as the weekend's picture: one thin line, with a dot where the lap starts. */
export function Track({ location, className }: { location: string; className?: string }) {
  const place = placeFor(location);
  const { path, box, points } = outlines[place.track as keyof typeof outlines];
  const [, , width, height] = box.split(" ").map(Number);
  return (
    <svg viewBox={box} role="img" aria-label={`The ${place.name} circuit`} className={className} overflow="visible">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={points[0][0]} cy={points[0][1]} r={Math.max(width, height) / 70} fill="currentColor" />
    </svg>
  );
}
