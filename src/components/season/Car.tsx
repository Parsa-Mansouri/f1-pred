import Image from "next/image";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";

/** A team's colour, pale enough for dark text and a car on it. */
export const tint = (colour?: string) => (colour ? `color-mix(in oklab, ${colour} 26%, white)` : undefined);

const SIZE = { tile: [540, 240], grid: [320, 813] } as const;

/** A car in its team's paint. A team without a picture shows as a bar of its colour, in the same space. */
export function Car({ view = "tile", constructorId, number = 0, colour, className }: {
  view?: "tile" | "grid";
  constructorId: string;
  number?: number;
  colour?: string;
  className?: string;
}) {
  const src = carPhoto(view, constructorId, number);
  const [width, height] = SIZE[view];
  return src ? (
    <Image src={src} alt="" width={width} height={height} unoptimized draggable={false} className={cx("pointer-events-none object-contain", className)} />
  ) : (
    <span aria-hidden className={cx("grid place-items-center", className)} style={{ aspectRatio: `${width} / ${height}` }}>
      <span className="h-1/5 w-3/5 rounded-full" style={{ background: colour }} />
    </span>
  );
}
