import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like home. The other routes have their own. */
export default function Loading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading">
        <div className="h-[203px] bg-ink" />
        <div className="flex flex-col gap-4 p-4">
          <Skeleton className="h-36" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
    </Screen>
  );
}
