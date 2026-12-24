import { Skeleton } from "@/components/ui/Skeleton";

/** The default loading state: a title, the two halves and some rows. */
export function PageSkeleton({ rows = 5, halves = true }: { rows?: number; halves?: boolean }) {
  return (
    <div className="flex flex-col gap-4 p-4" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-2/3" />
      {halves && (
        <div className="grid grid-cols-2 gap-1">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      )}
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  );
}
