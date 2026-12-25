import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-2 px-5 py-6 lg:px-8" role="status" aria-label="Loading">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="mt-4 h-13 w-full max-w-lg rounded-full!" />
      <Skeleton className="mt-6 mb-3 h-8 w-56" />
      {Array.from({ length: 11 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
