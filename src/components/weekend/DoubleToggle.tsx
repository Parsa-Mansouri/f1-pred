"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { setDouble } from "@/lib/data/actions";

export function DoubleToggle({ weekendId, active, elsewhere, spent }: {
  weekendId: number;
  active: boolean;
  /** Name of the weekend the token is on now, if it is another one. */
  elsewhere: string | null;
  /** The other weekend has started, so the token stays there. */
  spent: boolean;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  const press = () =>
    start(async () => {
      // A lost connection rejects, and inside a transition that would replace the whole page.
      const result = await setDouble(weekendId, !active).catch(() => ({
        ok: false as const,
        message: navigator.onLine ? "That didn't save. Try again." : "You're offline, so that didn't save.",
      }));
      setFailed(!result.ok);
      if (!result.ok) toast({ title: result.message, tone: "error" });
    });

  return (
    <section className="flex items-center gap-4 border-t border-rule px-4 py-4" aria-label="Double points">
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">Double points</h2>
        <p className="text-sm text-chalk-soft">
          {active
            ? "Everything you score this weekend counts twice."
            : elsewhere
              ? spent
                ? `You used yours at the ${elsewhere}.`
                : `Yours is on the ${elsewhere}. You can move it here.`
              : "Use it once a season, before you lock anything here."}
        </p>
      </div>
      {!(spent && !active) && (
        <Button variant="quiet" loading={pending} onClick={press} aria-invalid={failed || undefined}>
          {active ? "Take it back" : "Play it here"}
        </Button>
      )}
    </section>
  );
}
