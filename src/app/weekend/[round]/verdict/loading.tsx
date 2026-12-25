import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="h-14 lg:h-16" />
      <div className="asphalt px-5 pt-5 pb-8 lg:min-h-[calc(100svh-9rem)] lg:px-8 lg:pt-8">
        <Skeleton className="h-9 w-64 lg:h-12 lg:w-[30rem]" />
        <Skeleton className="mt-3 h-6 w-40" />
        <div className="mt-12 grid grid-cols-2 gap-4 lg:gap-[4vw]">
          <Skeleton className="h-40 lg:h-80" />
          <Skeleton className="h-40 lg:h-80" />
        </div>
      </div>
    </div>
  );
}
