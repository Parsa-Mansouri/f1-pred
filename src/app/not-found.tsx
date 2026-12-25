import Link from "next/link";
import { Screen } from "@/components/shell/Screen";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <Screen>
      <EmptyState
        title="Nothing here"
        action={
          <Link href="/" className="rounded-plate inline-flex min-h-12 items-center bg-chalk px-5 font-bold text-night">
            Go to the season
          </Link>
        }
      >
        That weekend or page doesn&apos;t exist.
      </EmptyState>
    </Screen>
  );
}
