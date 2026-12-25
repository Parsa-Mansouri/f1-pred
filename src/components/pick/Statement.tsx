"use client";

import { Field } from "@base-ui/react/field";
import { useId } from "react";

/** Your own words as the biggest thing on the page: a claim, not a form field. */
export function Statement({ label, value, onValueChange, placeholder }: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
}) {
  const counter = useId();
  return (
    <Field.Root className="min-w-0">
      <Field.Label className="block pb-2 text-chalk-soft">{label}</Field.Label>
      <Field.Control
        render={<textarea rows={5} />}
        value={value}
        onValueChange={onValueChange}
        maxLength={280}
        placeholder={placeholder}
        aria-describedby={counter}
        className="big block w-full resize-none rounded-2xl border border-transparent bg-lift-2 p-4 text-[1.5rem]! leading-[1.2]! [scrollbar-gutter:stable] hover:border-rule focus:border-chalk-soft lg:min-h-80 lg:p-8 lg:text-[2.5rem]!"
      />
      <span className="flex justify-between gap-3 pt-1.5 text-sm text-chalk-soft">
        <span>At least 3 characters.</span>
        <span id={counter} className="tabular shrink-0">
          {value.length}/280<span className="sr-only"> characters</span>
        </span>
      </span>
    </Field.Root>
  );
}
