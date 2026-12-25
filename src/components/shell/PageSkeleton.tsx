import { Skeleton } from "@/components/ui/Skeleton";

/** The default loading state: a title, a lead panel (or two side by side) and some smaller blocks. */
export function PageSkeleton({ rows = 5, halves = true }: { rows?: number; halves?: boolean }) {
  return (
    <div className="flex flex-col gap-6 px-5 py-5 lg:px-8 lg:py-8" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-2/3 max-w-md" />
      {halves && (
        <div className="grid grid-cols-2 gap-3 lg:gap-6">
          <Skeleton className="h-32 lg:h-56" />
          <Skeleton className="h-32 lg:h-56" />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={i === 0 ? "h-24 sm:col-span-2 lg:col-span-3" : "h-16"} />
        ))}
      </div>
    </div>
  );
}
