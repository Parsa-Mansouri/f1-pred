"use client";

import { Field } from "@base-ui/react/field";
import { useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";
import { CONTROL, LABEL } from "./field";
import { EyeIcon } from "./icons";

export interface TextFieldProps
  extends Omit<ComponentProps<"input">, "className" | "value" | "defaultValue" | "onChange" | "children"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Shown on a reserved line, so it never pushes the layout. */
  error?: string | null;
  hint?: string;
}

function Base({ label, value, onValueChange, error, hint, disabled, name, end, ...rest }: TextFieldProps & { end?: ReactNode }) {
  return (
    <Field.Root name={name} disabled={disabled} invalid={Boolean(error)} className="min-w-0">
      <Field.Label className={LABEL}>{label}</Field.Label>
      <span className="relative block">
        <Field.Control
          {...rest}
          value={value}
          onValueChange={onValueChange}
          className={cx(CONTROL, "h-12", Boolean(end) && "pr-12")}
        />
        {end}
      </span>
      <span className="block min-h-[1.375rem] pt-0.5 text-sm leading-snug">
        {error ? (
          <Field.Error match className="text-flop">
            {error}
          </Field.Error>
        ) : (
          hint && <Field.Description className="text-chalk-soft">{hint}</Field.Description>
        )}
      </span>
    </Field.Root>
  );
}

export function TextField(props: TextFieldProps) {
  return <Base {...props} />;
}

/** A TextField with a show and hide toggle. */
export function PasswordField(props: Omit<TextFieldProps, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <Base
      autoComplete="current-password"
      autoCapitalize="none"
      spellCheck={false}
      {...props}
      type={shown ? "text" : "password"}
      end={
        <button
          type="button"
          aria-label="Show password"
          aria-pressed={shown}
          disabled={props.disabled}
          onClick={() => setShown((on) => !on)}
          className="rounded-plate absolute top-0.5 right-0.5 grid size-11 place-items-center text-chalk-soft focus-visible:-outline-offset-3 active:bg-lift-2"
        >
          <EyeIcon off={shown} />
        </button>
      }
    />
  );
}
