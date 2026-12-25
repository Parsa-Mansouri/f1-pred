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
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 has-data-disabled:cursor-default has-data-disabled:text-chalk-soft">
      <BaseCheckbox.Root
        name={name}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next)}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        className="rounded-plate grid size-6 shrink-0 place-items-center border-2 border-rule bg-lift data-checked:border-chalk data-checked:bg-chalk data-checked:text-night data-disabled:bg-lift-2 data-disabled:data-checked:bg-chalk-soft"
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
          <span id={`${id}-description`} className="block text-sm text-chalk-soft">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
