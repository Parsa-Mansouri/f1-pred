import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like a pick: the bar, the road with the choice on it, then a car for every seat. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col lg:h-svh lg:min-h-[40rem]">
      <div className="h-14 shrink-0 lg:h-16" />
      <div className="asphalt h-64 shrink-0 lg:h-auto lg:flex-1" />
      <div className="grid grid-cols-4 gap-2 px-2.5 pt-3 pb-4 lg:grid-cols-11 lg:px-6 lg:pt-[1.8svh] lg:pb-[2.2svh]">
        {Array.from({ length: 22 }, (_, i) => (
          <Skeleton key={i} className="h-[5.5rem] lg:h-[clamp(6.5rem,14.5svh,14rem)]" />
        ))}
      </div>
    </div>
  );
}
