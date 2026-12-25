"use client";

import { Field } from "@base-ui/react/field";
import { useId } from "react";
import { cx } from "@/components/ui/cx";

const MAX = 280;

/** The words with one more name on the end, or unchanged if it would not fit. */
export function addName(text: string, name: string) {
  const next = text.trim() ? `${text.trimEnd()} ${name}` : name;
  return next.length <= MAX ? next : text;
}

/** Your own words painted on the road, behind the grid box's front line: a claim, not a form field. */
export function Statement({ label, value, onValueChange, placeholder, tone = "border-chalk" }: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  /** The colour of the painted line. */
  tone?: string;
}) {
  const counter = useId();
  return (
    <Field.Root className="relative flex min-h-0 min-w-0 flex-col lg:flex-1">
      <Field.Label className="sr-only">{label}</Field.Label>
      <span aria-hidden className={cx("pointer-events-none absolute inset-x-0 top-0 h-6 border-3 border-b-0 lg:h-[12cqh] lg:border-[max(3px,0.9cqh)] lg:border-b-0", tone)} />
      <Field.Control
        render={<textarea rows={3} />}
        value={value}
        onValueChange={onValueChange}
        maxLength={MAX}
        placeholder={placeholder}
        aria-describedby={counter}
        className={cx(
          "big relative mx-2 mt-2.5 block h-[7rem] resize-none rounded-lg bg-transparent px-2 py-1 text-center text-chalk [scrollbar-color:var(--color-rule)_transparent] [scrollbar-width:thin] placeholder:text-chalk/55 hover:bg-chalk/6 focus:bg-chalk/6 max-lg:[@media(height<42rem)]:h-[5.5rem] lg:mx-[2cqw] lg:mt-[4cqh] lg:h-auto lg:min-h-0 lg:flex-1 lg:content-center lg:pt-[9cqh] lg:pb-[2cqh]",
          value.length > 120 ? "text-[1.125rem]! leading-[1.25]! lg:text-[min(2.4vw,7cqh)]!" : "text-[1.375rem]! leading-[1.15]! lg:text-[min(3.6vw,13cqh)]!",
        )}
      />
      <span className="flex justify-between gap-3 px-1 pt-1 text-sm text-chalk-soft">
        {/* Keeps its space once met, so nothing below it moves. */}
        <span className={value.trim().length >= 3 ? "invisible" : undefined}>At least 3 characters.</span>
        <span id={counter} className="tabular shrink-0">
          {value.length}/{MAX}<span className="sr-only"> characters</span>
        </span>
      </span>
    </Field.Root>
  );
}
