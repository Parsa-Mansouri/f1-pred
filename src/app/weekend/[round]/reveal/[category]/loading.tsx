import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the comparison: a title, the one-line answer, two totals and the rows. */
export default function Loading() {
  return (
    <div className="gutter flex flex-col gap-4 pt-20" role="status" aria-label="Loading the reveal">
      <Skeleton className="h-9 w-1/2" />
      <Skeleton className="h-8 w-2/3" />
      <div className="flex justify-between">
        <Skeleton className="h-16 w-24" />
        <Skeleton className="h-16 w-24" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  );
}
