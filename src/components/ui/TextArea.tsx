"use client";

import { Field } from "@base-ui/react/field";
import { useId } from "react";
import { cx } from "./cx";
import { CONTROL, LABEL } from "./field";

export interface TextAreaProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  maxLength: number;
  error?: string | null;
  hint?: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  name?: string;
}

export function TextArea({ label, value, onValueChange, maxLength, error, hint, placeholder, rows = 3, disabled, name }: TextAreaProps) {
  const counter = useId();
  return (
    <Field.Root name={name} disabled={disabled} invalid={Boolean(error)} className="min-w-0">
      <Field.Label className={LABEL}>{label}</Field.Label>
      <Field.Control
        render={<textarea rows={rows} />}
        value={value}
        onValueChange={onValueChange}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-describedby={counter}
        className={cx(CONTROL, "block resize-none py-2 [scrollbar-gutter:stable]")}
      />
      <span className="flex min-h-[1.375rem] gap-3 pt-0.5 text-sm leading-snug">
        <span className="min-w-0 flex-1">
          {error ? (
            <Field.Error match className="text-flop">
              {error}
            </Field.Error>
          ) : (
            hint && <Field.Description className="text-chalk-soft">{hint}</Field.Description>
          )}
        </span>
        <span id={counter} className="tabular shrink-0 text-chalk-soft">
          {value.length}/{maxLength}
          <span className="sr-only"> characters</span>
        </span>
      </span>
    </Field.Root>
  );
}
