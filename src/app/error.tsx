"use client";

import { Screen } from "@/components/shell/Screen";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Screen>
      <EmptyState title="This page didn't load" action={<Button onClick={reset}>Try again</Button>}>
        Your locked picks are safe. Check your connection, then try again.
      </EmptyState>
    </Screen>
  );
}
