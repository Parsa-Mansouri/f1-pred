"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { setDouble } from "@/lib/data/actions";
import type { Slot } from "@/lib/types";

export function DoubleToggle({ weekendId, active, elsewhere, player }: {
  weekendId: number;
  active: boolean;
  /** Name of the weekend the token is on now, if it is another one. */
  elsewhere: string | null;
  player: Slot;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  const press = () =>
    start(async () => {
      const result = await setDouble(weekendId, !active);
      setFailed(!result.ok);
      if (!result.ok) toast({ title: result.message, tone: "error" });
    });

  return (
    <section className="flex items-center gap-4 border-t border-slot px-4 py-4" aria-label="Double points">
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">Double points</h2>
        <p className="text-sm text-ink-soft">
          {active
            ? "Everything you score this weekend counts twice."
            : elsewhere
              ? `Yours is on ${elsewhere}. You can move it here.`
              : "Use it once a season, before you lock anything here."}
        </p>
      </div>
      <Button variant={active ? "quiet" : "primary"} player={active ? undefined : player} loading={pending} onClick={press} aria-invalid={failed || undefined}>
        {active ? "Take it back" : "Play it here"}
      </Button>
    </section>
  );
}
