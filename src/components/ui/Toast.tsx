"use client";

import { Toast } from "@base-ui/react/toast";
import { useCallback, type ReactNode } from "react";
import { cx } from "./cx";
import { CloseIcon } from "./icons";

export interface ToastProviderProps {
  children: ReactNode;
}

export interface ToastOptions {
  title: string;
  description?: string;
  /** Errors are announced straight away. */
  tone?: "neutral" | "error";
  /** Milliseconds; 0 stays until dismissed. */
  timeout?: number;
}

/** Call inside a ToastProvider: `const toast = useToast(); toast({ title: "Locked" })`. */
export function useToast() {
  const { add } = Toast.useToastManager();
  return useCallback(
    ({ tone = "neutral", ...options }: ToastOptions) =>
      add({ ...options, type: tone, priority: tone === "error" ? "high" : "low" }),
    [add],
  );
}

function List() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["up", "right"]}
      className={cx(
        "rounded-plate pointer-events-auto touch-none select-none text-night wrap-break-word",
        "translate-x-(--toast-swipe-movement-x) translate-y-(--toast-swipe-movement-y)",
        "ease-out-strong transition-[translate,opacity] duration-250 data-swiping:transition-none",
        "data-ending-style:-translate-y-3 data-ending-style:opacity-0 data-starting-style:-translate-y-3 data-starting-style:opacity-0 data-limited:hidden",
        "motion-reduce:transition-[opacity]",
        toast.type === "error" ? "bg-flop" : "bg-chalk",
      )}
    >
      <Toast.Content className="flex items-start gap-2 py-1 pr-1 pl-4">
        <div className="min-w-0 flex-1 py-2">
          <Toast.Title className="font-medium leading-snug" />
          <Toast.Description className="text-sm leading-snug" />
        </div>
        <Toast.Close
          aria-label="Dismiss"
          className="rounded-plate grid size-11 shrink-0 place-items-center focus-visible:outline-night! focus-visible:-outline-offset-3 focus-visible:shadow-none"
        >
          <CloseIcon />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

/** Wrap the app once. Toasts sit at the top, clear of the thumb-reach actions. */
export function ToastProvider({ children }: ToastProviderProps) {
  return (
    <Toast.Provider limit={3}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-60 mx-auto flex w-[min(24rem,calc(100%-1.5rem))] flex-col gap-2">
          <List />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
