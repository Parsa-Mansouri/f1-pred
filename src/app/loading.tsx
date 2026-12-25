import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like home. The other routes have their own. */
export default function Loading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading">
        <div className="h-[203px] bg-chalk lg:h-[calc(min(15vw,32svh)*0.9+2.5rem)]" />
        <div className="hidden h-12 bg-chalk lg:block" />
        <div className="flex flex-col gap-4 p-4 lg:grid lg:grid-cols-[minmax(19rem,27%)_minmax(0,1fr)] lg:gap-10 lg:py-6 lg:gutter">
          <Skeleton className="h-36 lg:h-96" />
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(17.5rem,1fr))] lg:content-start lg:gap-2 min-[120rem]:grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]">
            {Array.from({ length: 24 }, (_, i) => (
              <Skeleton key={i} className={i < 5 ? "h-14" : "hidden h-14 lg:block"} />
            ))}
          </div>
        </div>
      </div>
    </Screen>
  );
}
