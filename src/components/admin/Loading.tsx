import { Screen } from "@/components/shell/Screen";
import { cx } from "@/components/ui/cx";
import { Skeleton } from "@/components/ui/Skeleton";

/** A title, then blocks in the page's own shape: how many, how tall and how they sit side by side. */
export function AdminLoading({ blocks, grid, block }: { blocks: number; grid: string; block: string }) {
  return (
    <Screen>
      <div role="status" aria-label="Loading" className="flex flex-col gap-8 px-5 pt-20 pb-10 lg:px-8">
        <Skeleton className="h-10 w-56 max-w-full" />
        <div className={cx("grid gap-3", grid)}>
          {Array.from({ length: blocks }, (_, i) => (
            <Skeleton key={i} className={block} />
          ))}
        </div>
      </div>
    </Screen>
  );
}
