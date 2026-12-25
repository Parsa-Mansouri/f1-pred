import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the weekend: the name, the circuit beside the next deadline, then the sessions. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="px-5 pt-20 lg:px-8 lg:pt-24">
      <Skeleton className="h-9 w-3/4 max-w-md lg:h-12" />
      <Skeleton className="mt-2 h-6 w-1/2 max-w-xs" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:gap-16">
        <Skeleton className="h-32 sm:h-48 lg:order-2 lg:h-[min(52svh,40rem)]" />
        <div className="flex flex-col justify-center gap-6">
          <Skeleton className="h-20 max-w-md" />
          <Skeleton className="h-24 max-w-xl" />
        </div>
      </div>
      <Skeleton className="mt-12 h-64" />
    </div>
  );
}
