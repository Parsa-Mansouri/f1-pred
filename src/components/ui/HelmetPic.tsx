import Image from "next/image";
import { helmetPhoto } from "@/lib/cars/helmets";
import { cx } from "./cx";

/** A driver's helmet beside their name, to tell teammates apart. Nothing for a driver without one. */
export function HelmetPic({ driverId, className }: { driverId?: string; className?: string }) {
  const src = driverId ? helmetPhoto(driverId) : null;
  return src && <Image src={src} alt="" width={256} height={256} unoptimized draggable={false} className={cx("pointer-events-none shrink-0 object-contain", className)} />;
}
