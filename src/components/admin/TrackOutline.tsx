import { placeFor } from "@/components/scene/places";
import { cx } from "@/components/ui/cx";
import outlines from "@/data/outlines.json";

/** The circuit as a thin line: the picture for a weekend. */
export function TrackOutline({ location, className }: { location: string; className?: string }) {
  const track = outlines[placeFor(location).track as keyof typeof outlines];
  return (
    <svg aria-hidden viewBox={track.box} className={cx("overflow-visible fill-none stroke-current", className)}>
      <path d={track.path} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
