"use client";

import { Button } from "@/components/ui/Button";

/** Minus, value, plus. A button that can't move any further is disabled. */
export function Stepper({ label, value, onLess, onMore }: {
  label: string;
  value: string;
  onLess: (() => void) | null;
  onMore: (() => void) | null;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-[1fr_3.5rem_5rem_3.5rem] items-center gap-2">
      <span className="font-medium">{label}</span>
      <Button variant="quiet" disabled={!onLess} onClick={onLess ?? undefined} aria-label={`${label}: earlier or lower`}>−</Button>
      <output className="big tabular text-center text-2xl">{value}</output>
      <Button variant="quiet" disabled={!onMore} onClick={onMore ?? undefined} aria-label={`${label}: later or higher`}>+</Button>
    </div>
  );
}
