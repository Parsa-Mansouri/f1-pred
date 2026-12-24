"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cx } from "./cx";

export interface SegmentedProps<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
  disabled?: boolean;
}

/** A small either/or switch, such as Driver, Team or Other. */
export function Segmented<T extends string>({ label, options, value, onValueChange, disabled }: SegmentedProps<T>) {
  const index = options.findIndex((option) => option.value === value);

  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      disabled={disabled}
      className="rounded-plate bg-slot p-1"
    >
      <span className="relative grid auto-cols-fr grid-flow-col">
        {index >= 0 && (
          <span
            aria-hidden
            className="rounded-plate ease-out-strong absolute inset-y-0 left-0 bg-white shadow-[0_1px_3px_rgb(20_22_31/0.25)] transition-transform duration-200 motion-reduce:transition-none"
            style={{ width: `${100 / options.length}%`, transform: `translateX(${index * 100}%)` }}
          />
        )}
        {options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            className={cx(
              "rounded-plate relative grid min-h-11 min-w-0 cursor-pointer select-none place-items-center px-2 text-center text-sm leading-tight font-semibold wrap-break-word",
              "text-ink-soft data-checked:text-ink data-disabled:cursor-default",
            )}
          >
            {option.label}
          </Radio.Root>
        ))}
      </span>
    </RadioGroup>
  );
}
