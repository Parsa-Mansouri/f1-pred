import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the page: the title and the three grid boxes on the road, then the question. */
export default function Loading() {
  return (
    <div className="flex min-h-svh flex-col pt-14 lg:pt-16" role="status" aria-label="Loading P-What">
      <div className="asphalt gutter flex flex-col gap-4 py-5 lg:flex-1">
        <Skeleton className="h-9 w-1/3 lg:w-1/5" />
        <div className="grid h-72 grid-cols-3 gap-3 lg:h-auto lg:flex-1">
          <Skeleton className="h-full" />
          <Skeleton className="h-full" />
          <Skeleton className="h-full" />
        </div>
      </div>
      <div className="gutter flex flex-col gap-3 py-6">
        <Skeleton className="h-9 w-2/3 lg:w-1/3" />
        <Skeleton className="h-16 lg:w-1/2" />
      </div>
    </div>
  );
}
