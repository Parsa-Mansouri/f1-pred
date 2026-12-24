import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <Screen>
      <div className="flex flex-col gap-4 p-4" role="status" aria-label="Loading">
        <Skeleton className="h-10 w-2/3" />
        <div className="grid grid-cols-2 gap-1">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    </Screen>
  );
}
