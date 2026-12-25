import Image from "next/image";
import { cx } from "@/components/ui/cx";
import { carPhoto } from "@/lib/cars/photos";
import type { Car } from "./facts";

/** The wash of a team's colour that sits behind its car. */
export const tint = (colour: string) => `color-mix(in oklab, ${colour} 26%, white)`;

/** A driver's car from the front corner. A team without a picture shows its colour in the same space. */
export function CarPic({ car, eager, className }: { car: Car; eager?: boolean; className?: string }) {
  const src = carPhoto("tile", car.team.id, car.number);
  return (
    <span aria-hidden className={cx("block aspect-[9/4] w-full", className)}>
      {src ? (
        <Image src={src} alt="" width={540} height={240} unoptimized draggable={false} loading={eager ? "eager" : "lazy"} className="size-full object-contain" />
      ) : (
        <span className="mx-auto block h-full w-1/2 scale-y-25 rounded-full" style={{ background: car.team.colour }} />
      )}
    </span>
  );
}
