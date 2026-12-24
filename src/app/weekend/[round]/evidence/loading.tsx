import { PageSkeleton } from "@/components/shell/PageSkeleton";

export default function Loading() {
  return <PageSkeleton halves={false} rows={8} />;
}
