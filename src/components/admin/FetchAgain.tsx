"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { requeueSession } from "@/lib/data/actions";
import type { SessionKind } from "@/lib/types";
import { Confirm } from "./Confirm";

export function FetchAgain({ weekendId, kind, what, label = "Fetch again" }: {
  weekendId: number;
  kind: SessionKind;
  what: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="quiet" onClick={() => setOpen(true)}>{label}</Button>
      <Confirm
        open={open}
        onOpenChange={setOpen}
        title="Fetch again?"
        description={`Asks the data sources for the ${what} result and evidence again, within about five minutes. A new result can change scores. Your overrides stay on top.`}
        confirmLabel="Fetch again"
        action={() => requeueSession(weekendId, kind)}
        wording={{ invalid_pick: "That session doesn't exist." }}
        done="Queued to fetch"
      />
    </>
  );
}
