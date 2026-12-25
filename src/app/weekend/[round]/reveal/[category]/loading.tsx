import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the reveal: the title, the two totals and the road with five places. */
export default function Loading() {
  return (
    <div className="flex min-h-svh flex-col pt-14 lg:pt-16" role="status" aria-label="Loading the reveal">
      <div className="asphalt gutter flex flex-1 flex-col gap-3 py-5">
        <Skeleton className="h-9 w-1/2 lg:w-1/4" />
        <div className="flex justify-between">
          <Skeleton className="h-16 w-24" />
          <Skeleton className="h-16 w-24" />
        </div>
        <div className="flex flex-1 flex-col gap-2 lg:flex-row">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="min-h-14 flex-1" />
          ))}
        </div>
      </div>
    </div>
  );
}
