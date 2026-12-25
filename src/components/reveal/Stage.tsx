"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/Button";

/** The film-title ease: fast in, long settle. */
export const CUT = [0.16, 1, 0.3, 1] as const;

/**
 * Whether the full-screen title sequence is up. It plays with the reveal's own steps, holds on the
 * last card for `holdMs`, and can be left at any moment. Reduced motion gets the finished page.
 */
export function useStage(
  reveal: { done: boolean; asking: boolean; still: boolean; showAll: () => void },
  settled: boolean,
  holdMs: number,
) {
  const reduced = Boolean(useReducedMotion());
  const [closed, setClosed] = useState(false);
  const playing = !settled && !reveal.asking && !reveal.still;
  const open = playing && !reduced && !closed;
  const { done, showAll } = reveal;

  // Next keeps a page alive after you leave it, so the sequence starts over with the reveal.
  useLayoutEffect(() => () => setClosed(false), []);

  useEffect(() => {
    if (playing && reduced && !done) showAll();
  }, [playing, reduced, done, showAll]);

  useEffect(() => {
    if (!open || !done) return;
    const timer = window.setTimeout(() => setClosed(true), holdMs);
    return () => window.clearTimeout(timer);
  }, [open, done, holdMs]);

  return {
    open,
    /** The comparison underneath may show itself. */
    landed: settled || reveal.still || closed || (reduced && done),
    skip: () => {
      showAll();
      setClosed(true);
    },
  };
}

/** The road, full screen, for the head-to-head. A tap, Esc or the button ends it. */
export function Stage({ open, onSkip, title, announce, finalFocus, children }: {
  open: boolean;
  onSkip: () => void;
  title: string;
  /** Read out as each card lands. */
  announce: string;
  finalFocus: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onSkip()}>
      <Dialog.Portal>
        <Dialog.Popup
          finalFocus={finalFocus}
          onClick={onSkip}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden asphalt transition-[opacity,scale] duration-400 ease-out-strong select-none data-ending-style:scale-105 data-ending-style:opacity-0 data-starting-style:opacity-0"
        >
          <Dialog.Title className="gutter title pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 text-center text-lg lg:pt-6 lg:text-3xl">
            {title}
          </Dialog.Title>
          <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
          <p role="status" className="sr-only">
            {announce}
          </p>
          <div className="gutter flex justify-center pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button variant="quiet" size="lg" className="min-w-48">
              Show all
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
