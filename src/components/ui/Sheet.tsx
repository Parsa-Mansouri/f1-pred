"use client";

import { Dialog } from "@base-ui/react/dialog";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { useRef, type ReactNode, type RefObject } from "react";
import { CloseIcon } from "./icons";
import { FADE, SPRING } from "./motion";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Pinned under the scrolling body. */
  footer?: ReactNode;
  /** Element to focus on open. Defaults to the close button. */
  initialFocus?: RefObject<HTMLElement | null>;
}

/** Bottom sheet. Drag the header down to dismiss; a flick counts as much as distance. */
export function Sheet({ open, onOpenChange, title, description, children, footer, initialFocus }: SheetProps) {
  const reduced = useReducedMotion();
  const drag = useDragControls();
  const panel = useRef<HTMLDivElement>(null);
  const away = reduced ? { opacity: 0 } : { y: "110%", opacity: 0.999 };
  const here = reduced ? { opacity: 1 } : { y: 0, opacity: 1 };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal keepMounted>
            <Dialog.Backdrop
              render={<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={reduced ? FADE : SPRING} />}
              className="fixed inset-0 z-40 bg-black/60"
            />
            <Dialog.Popup
              ref={panel}
              initialFocus={initialFocus}
              render={
                <motion.div
                  initial={away}
                  animate={here}
                  exit={away}
                  transition={reduced ? FADE : SPRING}
                  drag={reduced ? false : "y"}
                  dragControls={drag}
                  dragListener={false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  // Upwards there is nothing more to see, so it resists. Downwards it follows the finger.
                  dragElastic={{ top: 0.06, bottom: 1 }}
                  dragTransition={{ bounceStiffness: 420, bounceDamping: 36 }}
                  onDragEnd={(_, info) => {
                    const height = panel.current?.offsetHeight ?? 400;
                    // Where the flick would come to rest, not where the finger lifted.
                    if (info.offset.y + info.velocity.y * 0.2 > height * 0.45) onOpenChange(false);
                  }}
                />
              }
              className="rounded-t-3xl fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[94svh] w-full max-w-lg flex-col lg:bottom-8 lg:max-w-2xl lg:rounded-3xl lg:after:hidden bg-lift wrap-break-word after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-night"
            >
              <div
                className="shrink-0 cursor-grab touch-none select-none px-4 pt-2 active:cursor-grabbing"
                onPointerDown={(event) => {
                  if (!(event.target as HTMLElement).closest("button")) drag.start(event);
                }}
              >
                <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-chalk-soft" />
                <div className="flex items-center gap-2">
                  <Dialog.Title className="big min-w-0 flex-1 py-2 text-xl">{title}</Dialog.Title>
                  <Dialog.Close
                    aria-label="Close"
                    className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-chalk/10 active:bg-chalk/16"
                  >
                    <CloseIcon />
                  </Dialog.Close>
                </div>
                {description && <Dialog.Description className="pb-2 text-sm text-chalk-soft">{description}</Dialog.Description>}
              </div>
              <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pointer-fine:px-2 pointer-fine:[scrollbar-gutter:stable_both-edges] pb-[max(1rem,env(safe-area-inset-bottom))]">
                {children}
              </div>
              {footer && (
                <div className="shrink-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {footer}
                </div>
              )}
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
