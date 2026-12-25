"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { rulePick } from "@/lib/data/actions";
import type { RuledCategory } from "@/lib/types";
import { NO_ANSWER, useActed } from "./Voting";

const CHOICES = [
  { value: true, label: "Came true" },
  { value: false, label: "Didn't" },
];

/** Judging the other player's call. It can be changed, so there's no confirm step. */
export function RuleButtons({ weekendId, category, cameTrue, label }: {
  weekendId: number;
  category: RuledCategory;
  /** Null while unjudged. */
  cameTrue: boolean | null;
  label: string;
}) {
  const [saving, setSaving] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const acted = useActed();

  async function rule(value: boolean) {
    if (saving !== null || value === cameTrue) return;
    setSaving(value);
    acted();
    setError("");
    try {
      const result = await rulePick(weekendId, category, value);
      if (!result.ok) setError(result.message);
    } catch {
      setError(NO_ANSWER);
    } finally {
      setSaving(null);
    }
  }

  return (
    <div id={`judge-${category}`} role="group" aria-label={label} className="pt-2">
      <div className="grid grid-cols-2 gap-2">
        {CHOICES.map((choice) => (
          <Button
            key={choice.label}
            variant={cameTrue === choice.value ? "primary" : "quiet"}
            aria-pressed={cameTrue === choice.value}
            loading={saving === choice.value}
            onClick={() => rule(choice.value)}
          >
            {choice.label}
          </Button>
        ))}
      </div>
      <p role="alert" className="min-h-5 text-sm text-flop">{error}</p>
    </div>
  );
}
