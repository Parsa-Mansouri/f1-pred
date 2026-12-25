import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the weekend: the road with the name, the next deadline, the circuit and the lock board. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col lg:h-svh">
      <div className="h-14 shrink-0 lg:h-16" />
      <div className="asphalt flex flex-1 flex-col gap-6 px-5 pt-5 pb-6 lg:px-8 lg:pt-8">
        <Skeleton className="h-9 w-3/4 max-w-2xl lg:h-20" />
        <Skeleton className="h-6 w-1/2 max-w-xs" />
        <Skeleton className="h-32 lg:flex-1" />
        <Skeleton className="h-56 lg:h-40" />
      </div>
    </div>
  );
}
