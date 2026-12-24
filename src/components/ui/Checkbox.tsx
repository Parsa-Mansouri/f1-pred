"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { useId } from "react";
import { CheckIcon } from "./icons";

export interface CheckboxProps {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
}

/** The whole row is the target. */
export function Checkbox({ label, description, checked, onCheckedChange, disabled, name }: CheckboxProps) {
  const id = useId();
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 has-data-disabled:cursor-default has-data-disabled:text-ink-soft">
      <BaseCheckbox.Root
        name={name}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next)}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        className="rounded-plate grid size-6 shrink-0 place-items-center border-2 border-edge bg-white data-checked:border-ink data-checked:bg-ink data-checked:text-white data-disabled:bg-slot data-disabled:data-checked:bg-ink-soft"
      >
        <BaseCheckbox.Indicator>
          <CheckIcon />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      <span className="min-w-0 wrap-break-word">
        <span id={`${id}-label`} className="block font-semibold leading-6">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="block text-sm text-ink-soft">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
