import { Screen } from "@/components/shell/Screen";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <Screen>
      <div className="flex flex-col gap-4 p-4 lg:flex-1 lg:flex-row lg:gap-0 lg:p-0" role="status" aria-label="Loading">
        <Skeleton className="h-32 w-full lg:hidden" />
        <Skeleton className="h-20 w-full lg:hidden" />
        <Skeleton className="h-20 w-full lg:hidden" />
        <div className="hidden flex-1 border-b-8 border-parsa-deep bg-parsa lg:block" />
        <div className="hidden flex-1 border-b-8 border-amir-deep bg-amir lg:block" />
      </div>
    </Screen>
  );
}
