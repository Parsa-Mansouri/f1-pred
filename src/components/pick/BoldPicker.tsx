"use client";

import { TextArea } from "@/components/ui/TextArea";
import { lockBold } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Slot } from "@/lib/types";
import { LockBar } from "./LockBar";
import { parseStored, useStored } from "./stored";

export function BoldPicker({ weekendId, player, otherName, draft, locker }: {
  weekendId: number;
  player: Slot;
  otherName: string;
  draft: string;
  locker: string | null;
}) {
  const [stored, setStored] = useStored(draft);
  const saved = parseStored(stored).text;
  const text = typeof saved === "string" ? saved : "";
  const ready = text.trim().length >= 3;

  return (
    <>
      <div className="px-4 pt-1 pb-3">
        <p className="pb-3 text-sm">
          {RULES.bold} points if it comes true. {otherName} judges it after the race.
        </p>
        <TextArea
          label="Your bold prediction"
          value={text}
          onValueChange={(next) => setStored(next ? JSON.stringify({ text: next }) : null)}
          maxLength={280}
          rows={6}
          placeholder="Someone starting outside the top ten finishes on the podium"
          hint="At least 3 characters."
        />
      </div>
      <LockBar
        player={player}
        label="Lock prediction"
        ready={ready}
        note={ready ? "Not locked yet." : "Nothing written yet."}
        locker={locker}
        confirmTitle="Lock your prediction?"
        draft={draft}
        lock={() => lockBold(weekendId, text.trim())}
        summary={<p className="rounded-plate bg-night p-3 wrap-break-word whitespace-pre-line">{text.trim()}</p>}
      />
    </>
  );
}
