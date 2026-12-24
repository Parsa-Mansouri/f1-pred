import { Skeleton } from "@/components/ui/Skeleton";

/** Shaped like the board: a title, three slots and the text under them. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-4 p-4" role="status" aria-label="Loading P-What">
      <Skeleton className="h-10 w-1/2" />
      <div className="grid grid-cols-3 gap-1.5">
        <Skeleton className="h-17" />
        <Skeleton className="h-17" />
        <Skeleton className="h-17" />
      </div>
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-24" />
    </div>
  );
}
