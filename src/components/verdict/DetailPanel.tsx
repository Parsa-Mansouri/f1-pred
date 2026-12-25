"use client";

import { Dialog } from "@base-ui/react/dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { FADE, SPRING } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/Sheet";

const WIDE = "(min-width: 64rem)";
function subscribe(changed: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** One driver or team: a sheet from the bottom on a phone, a panel at the right edge on a wide screen. */
export function DetailPanel({ open, onClose, title, children, footer }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);
  const still = useReducedMotion();
  const change = (next: boolean) => !next && onClose();

  if (!wide) {
    return <Sheet open={open} onOpenChange={change} title={title} footer={footer}>{children}</Sheet>;
  }

  const away = still ? { opacity: 0 } : { x: "100%" };
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal keepMounted>
            <Dialog.Backdrop
              render={<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={still ? FADE : SPRING} />}
              className="fixed inset-0 z-40 bg-black/50"
            />
            <Dialog.Popup
              render={<motion.div initial={away} animate={still ? { opacity: 1 } : { x: 0 }} exit={away} transition={still ? FADE : SPRING} />}
              className="fixed inset-y-0 right-0 z-50 flex w-[30rem] max-w-full flex-col bg-lift wrap-break-word 2xl:w-[36rem]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 pt-4 pr-4 pb-3 pl-8">
                <Dialog.Title className="big min-w-0 text-3xl">{title}</Dialog.Title>
                <Dialog.Close aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-chalk/10">
                  <CloseIcon />
                </Dialog.Close>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pb-6 [scrollbar-gutter:stable]">{children}</div>
              {footer && <div className="shrink-0 px-8 py-4">{footer}</div>}
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
