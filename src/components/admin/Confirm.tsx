"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/data/errors";

/**
 * The database's messages are written for a player making a pick. These say what the same
 * refusal means for the admin action that was tried.
 */
export type Wording = Partial<Record<string, string>>;

export interface ConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Names the effect of going ahead. */
  description: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Return null to stay open without sending, for a field that still needs filling in. */
  action: () => Promise<ActionResult<unknown>> | null;
  wording?: Wording;
  done: string;
  onDone?: () => void;
}

export function Confirm({ open, onOpenChange, action, wording, done, onDone, danger, children, ...rest }: ConfirmProps) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  async function send() {
    setRefusal(null);
    let result: ActionResult<unknown> | null;
    try {
      const request = action();
      if (!request) return;
      setPending(true);
      result = await request;
    } catch {
      result = { ok: false, code: "unknown", message: "That didn't go through. Reload the page, then try again." };
    }
    setPending(false);
    if (!result.ok) return setRefusal(wording?.[result.code] ?? result.message);
    onOpenChange(false);
    toast({ title: done });
    onDone?.();
  }

  return (
    <Dialog
      {...rest}
      open={open}
      onOpenChange={(next) => {
        setRefusal(null);
        onOpenChange(next);
      }}
      onConfirm={send}
      loading={pending}
      tone={danger ? "danger" : "primary"}
    >
      {children}
      {refusal && <Notice kind="error" title="Not done">{refusal}</Notice>}
    </Dialog>
  );
}
