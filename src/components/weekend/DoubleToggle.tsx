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

  // Nothing to do here any more, only to know.
  if (spent && !active) return <p className="text-chalk-soft">Double points: used at the {elsewhere}.</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Button variant="quiet" size="lg" loading={pending} onClick={press} aria-invalid={failed || undefined}>
        <span aria-hidden className="big text-xl">×2</span>{active ? "Take double points back" : "Play double points"}
      </Button>
      <p className="max-w-[26ch] text-sm text-chalk-soft">
        {active ? "Everything you score here counts twice." : elsewhere ? `Yours is on the ${elsewhere}. This moves it here.` : "Once a season, before you lock anything here."}
      </p>
    </div>
  );
}
