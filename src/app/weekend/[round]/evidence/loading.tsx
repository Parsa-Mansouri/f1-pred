import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="h-14 lg:h-16" />
      <div className="asphalt px-5 pt-5 pb-8 lg:min-h-[calc(100svh-9rem)] lg:px-8 lg:pt-8">
        <Skeleton className="h-9 w-40 lg:h-12" />
        <Skeleton className="mt-3 h-6 w-48" />
        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-[1.9fr_1fr_1fr] lg:gap-[3vw]">
          <Skeleton className="h-44 max-lg:col-span-2 lg:h-80" />
          <Skeleton className="h-28 lg:h-52 lg:self-end" />
          <Skeleton className="h-28 lg:h-52 lg:self-end" />
        </div>
      </div>
    </div>
  );
}
