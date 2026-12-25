import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";
import { Mark } from "@/components/ui/Mark";

/** Shaped like home: the mark, open space for the scene, and the one action at the foot. The other routes have their own. */
export default function Loading() {
  return (
    <Screen>
      <div role="status" aria-label="Loading" className="flex flex-1 flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-8">
        <Mark className="h-5 self-start" />
        <div className="flex flex-col gap-3 lg:max-w-sm">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-12" />
        </div>
      </div>
    </Screen>
  );
}
