"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps } from "react";
import type { Slot } from "@/lib/types";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "quiet" | "danger";

export interface ButtonProps extends Omit<ComponentProps<typeof BaseButton>, "className"> {
  variant?: ButtonVariant;
  /** Paints a primary button in that player's colour. */
  player?: Slot;
  size?: "md" | "lg";
  /** Blocks presses and shows a spinner over the label, so the width never changes. */
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const LOOK: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white hover:bg-ink-soft",
  quiet: "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-edge)] hover:bg-slot",
  danger: "bg-flop text-white hover:brightness-90",
};
const PLAYER: Record<Slot, string> = {
  1: "bg-cobalt text-white hover:bg-cobalt-deep",
  2: "bg-marigold text-ink hover:bg-marigold-deep",
};

export function Button({
  variant = "primary",
  player,
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <BaseButton
      {...rest}
      type={type}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      aria-busy={loading || undefined}
      className={cx(
        "rounded-plate relative inline-flex min-w-0 select-none items-center justify-center px-5 text-center font-bold leading-tight",
        "ease-out-strong transition-transform duration-100 active:scale-[0.97] data-disabled:active:scale-100",
        size === "lg" ? "min-h-14 text-lg" : "min-h-12 text-base",
        fullWidth && "w-full",
        disabled && !loading
          ? "cursor-default! bg-slot text-ink-soft"
          : player && variant === "primary"
            ? PLAYER[player]
            : LOOK[variant],
        className,
      )}
    >
      <span className={cx("inline-flex items-center gap-2", loading && "opacity-0")}>{children}</span>
      {loading && (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <span className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-pulse" />
        </span>
      )}
    </BaseButton>
  );
}
