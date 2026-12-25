"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { cx } from "@/components/ui/cx";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/data/errors";
import type { Slot } from "@/lib/types";
import { markLocked, store } from "./stored";

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

/** The server has moved on, so the page needs to show what it says now. */
const STALE = ["closed", "too_late", "voided", "already_locked"];

export interface LockBarProps {
  player: Slot;
  label: string;
  ready: boolean;
  /** Said above the button: what is still missing, or what is chosen. */
  note: string;
  /** The other player's name, once they have locked. */
  locker: string | null;
  confirmTitle: string;
  /** What is about to be locked, shown in the dialog. */
  summary: ReactNode;
  draft: string;
  lock: () => Promise<ActionResult>;
  /** On the starting grid, at the edge of the asphalt. */
  onGrid?: boolean;
}

export function LockBar({ player, label, ready, note, locker, confirmTitle, summary, draft, lock, onGrid = false }: LockBarProps) {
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
        markLocked();
        store(draft, null);
        setOpen(false);
      } else if (STALE.includes(result.code)) {
        markLocked();
        setOpen(false);
        toast({ title: result.message, tone: "error" });
        router.refresh();
      } else {
        setError({ message: result.message, signIn: result.code === "signed_out" || result.code === "not_a_player" });
      }
    } catch {
      // The request never got an answer.
      setError({
        message: navigator.onLine
          ? "That didn't save. Try again. Your choice is kept on this phone."
          : "You're offline, so that didn't save. Your choice is kept on this phone.",
        signIn: false,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {/* In thumb reach on a phone; on a wide screen it sits under the picks it locks. */}
      <div className={cx("sticky bottom-0 z-30 mt-auto px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:mt-0 lg:px-0", onGrid ? "asphalt lg:p-0" : "bg-night lg:pt-4 lg:pb-8")}>
        <p className={cx("min-h-5 pb-1 text-center text-sm", onGrid ? "text-chalk lg:pb-2 lg:text-base" : "text-chalk-soft")}>
          {online ? (
            // A long name gives way, never the words around it.
            <span className={cx("flex justify-center gap-1", onGrid && "lg:flex-wrap")}>
              <span className="min-w-0 truncate">{note}</span>
              {locker && (
                <span className="flex min-w-0 gap-1">
                  <span className="min-w-0 truncate">{locker}</span>
                  <span className="shrink-0">has locked.</span>
                </span>
              )}
            </span>
          ) : (
            "You're offline. Your choice is kept on this phone."
          )}
        </p>
        <Button
          player={player}
          size="lg"
          fullWidth
          className={cx(onGrid && "lg:min-h-14", onGrid && (!ready || !online) && "bg-lift text-chalk")}
          disabled={!ready || !online}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          {label}
        </Button>
      </div>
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
        <div className="grid grid-cols-[minmax(0,1fr)] *:col-start-1 *:row-start-1">
          <div className={error ? "invisible" : undefined}>{summary}</div>
          {error && (
            <div className="self-center">
              <Notice
                kind="error"
                title={error.message}
                action={
                  error.signIn ? (
                    <Link href="/login" className="inline-flex min-h-11 items-center rounded-full font-medium text-chalk underline">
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
