import { cx } from "./cx";

export interface SkeletonProps {
  /** Give it the size of what it stands in for. */
  className?: string;
}

export function Skeleton({ className = "h-12 w-full" }: SkeletonProps) {
  return <span aria-hidden className={cx("rounded-plate block bg-lift-2 motion-safe:animate-pulse", className)} />;
}
