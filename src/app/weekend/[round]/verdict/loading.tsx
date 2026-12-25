import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 px-5 py-6 lg:px-8" role="status" aria-label="Loading">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="mt-4 h-24 w-full max-w-2xl" />
      <Skeleton className="h-16 w-48" />
      {[0, 1].map((i) => (
        <div key={i} className="mt-8 grid grid-cols-2 gap-5">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ))}
    </div>
  );
}
