"use client";

import { Screen } from "@/components/shell/Screen";
import { Button } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Screen>
      <div className="my-auto px-5 py-12 lg:px-8">
        <Mark className="h-8" />
        <h1 className="big mt-8 text-[1.75rem] lg:text-[2.75rem]">This page didn&apos;t load</h1>
        <p className="mt-3 max-w-[40ch] text-chalk-soft lg:text-lg">Your locked picks are safe. Check your connection, then try again.</p>
        <Button size="lg" onClick={reset} className="mt-8 max-sm:w-full">Try again</Button>
      </div>
    </Screen>
  );
}
