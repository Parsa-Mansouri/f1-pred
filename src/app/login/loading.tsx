import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <Screen>
      <div className="flex flex-col gap-4 p-4" role="status" aria-label="Loading">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </Screen>
  );
}
