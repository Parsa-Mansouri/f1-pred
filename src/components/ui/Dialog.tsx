"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import type { Slot } from "@/lib/types";
import { Button } from "./Button";
import { FADE, SPRING } from "./motion";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Extra content, such as the plates about to be locked. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** The caller closes the dialog once the action has succeeded. */
  onConfirm: () => void;
  tone?: "primary" | "danger";
  player?: Slot;
  /** Keeps the dialog open and blocks both buttons from repeating. */
  loading?: boolean;
}

/** Confirm step for irreversible actions. Pressing outside does not dismiss it. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Go back",
  onConfirm,
  tone = "primary",
  player,
  loading = false,
}: DialogProps) {
  const reduced = useReducedMotion();
  const hidden = reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 };
  const shown = reduced ? { opacity: 1 } : { opacity: 1, scale: 1 };

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => (next || !loading) && onOpenChange(next)}>
      <AnimatePresence>
        {open && (
          <AlertDialog.Portal keepMounted>
            <AlertDialog.Backdrop
              render={<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} />}
              className="fixed inset-0 z-40 bg-ink/60"
            />
            <AlertDialog.Popup
              render={<motion.div initial={hidden} animate={shown} exit={hidden} transition={reduced ? FADE : SPRING} />}
              className="rounded-plate fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100svh-2rem)] w-[min(24rem,calc(100%-2rem))] flex-col gap-4 overflow-y-auto overscroll-contain bg-white p-5 wrap-break-word"
            >
              <AlertDialog.Title className="display text-3xl">{title}</AlertDialog.Title>
              {description && <AlertDialog.Description className="text-ink-soft">{description}</AlertDialog.Description>}
              {children}
              <div className="grid grid-cols-2 gap-2">
                <AlertDialog.Close render={<Button variant="quiet" disabled={loading} />}>{cancelLabel}</AlertDialog.Close>
                <Button variant={tone} player={player} loading={loading} onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        )}
      </AnimatePresence>
    </AlertDialog.Root>
  );
}
