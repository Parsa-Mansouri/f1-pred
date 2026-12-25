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
  primary: "bg-chalk text-night hover:bg-chalk-soft",
  quiet: "bg-white/10 text-chalk hover:bg-white/18",
  danger: "bg-flop text-night hover:brightness-90",
};
const PLAYER: Record<Slot, string> = {
  1: "bg-parsa text-night hover:bg-parsa-deep",
  2: "bg-amir text-night hover:bg-amir-deep",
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
        "rounded-full relative inline-flex min-w-0 select-none items-center justify-center px-5 text-center font-medium leading-tight",
        "ease-out-strong transition-[transform,background-color] duration-150 active:scale-[0.97] data-disabled:active:scale-100",
        size === "lg" ? "min-h-12 text-[1.05rem]" : "min-h-11 text-base",
        fullWidth && "w-full",
        disabled && !loading
          ? "cursor-default! bg-lift-2 text-chalk-soft"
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
