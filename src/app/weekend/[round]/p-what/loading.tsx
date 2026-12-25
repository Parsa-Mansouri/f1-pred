import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the page: a title, the question and the three rolls. */
export default function Loading() {
  return (
    <div className="gutter flex flex-col gap-4 pt-20" role="status" aria-label="Loading P-What">
      <Skeleton className="h-9 w-1/3" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-20" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}
