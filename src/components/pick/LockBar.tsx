"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/data/errors";
import type { Slot } from "@/lib/types";
import { store } from "./stored";

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

/** The server has moved on, so the page needs to show what it says now. */
const STALE = ["closed", "voided", "already_locked"];

export interface LockBarProps {
  player: Slot;
  label: string;
  ready: boolean;
  /** Said above the button: what is still missing, or what is chosen. */
  note: string;
  confirmTitle: string;
  /** What is about to be locked, shown in the dialog. */
  summary: ReactNode;
  draft: string;
  lock: () => Promise<ActionResult>;
}

export function LockBar({ player, label, ready, note, confirmTitle, summary, draft, lock }: LockBarProps) {
  const router = useRouter();
  const toast = useToast();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; signIn: boolean } | null>(null);

  // Next keeps this page alive when you leave it; the dialog shouldn't be.
  useLayoutEffect(() => () => setOpen(false), []);

  async function confirm() {
    setSaving(true);
    setError(null);
    try {
      const result = await lock();
      if (result.ok) {
        store(draft, null);
        setOpen(false);
      } else if (STALE.includes(result.code)) {
        setOpen(false);
        toast({ title: result.message, tone: "error" });
        router.refresh();
      } else {
        setError({ message: result.message, signIn: result.code === "not_a_player" });
      }
    } catch {
      // The request never got an answer: no connection, or the session has ended.
      setError({
        message: navigator.onLine
          ? "That didn't save. You may have been signed out. Your choice is kept on this phone."
          : "You're offline, so that didn't save. Your choice is kept on this phone.",
        signIn: navigator.onLine,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <BottomBar note={<span className="block truncate">{online ? note : "You're offline. Your choice is kept on this phone."}</span>}>
        <Button
          player={player}
          size="lg"
          disabled={!ready || !online}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          {label}
        </Button>
      </BottomBar>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={confirmTitle}
        description="You can't change it after this."
        confirmLabel="Lock it"
        player={player}
        loading={saving}
        onConfirm={confirm}
      >
        {/* The error takes the summary's place, so the buttons stay where they are. */}
        <div className="grid *:col-start-1 *:row-start-1">
          <div className={error ? "invisible" : undefined}>{summary}</div>
          {error && (
            <div className="self-center">
              <Notice
                kind="error"
                title={error.message}
                action={
                  error.signIn ? (
                    <Link href="/login" className="rounded-plate inline-flex min-h-11 items-center font-bold text-ink underline">
                      Sign in again
                    </Link>
                  ) : undefined
                }
              />
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
