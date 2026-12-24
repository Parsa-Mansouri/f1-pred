import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { Screen } from "@/components/shell/Screen";

export default function Loading() {
  return (
    <Screen>
      <PageSkeleton halves={false} rows={6} />
    </Screen>
  );
}
