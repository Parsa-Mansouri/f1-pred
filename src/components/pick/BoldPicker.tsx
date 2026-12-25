"use client";

import { lockBold } from "@/lib/data/actions";
import { RULES } from "@/lib/scoring/rules";
import type { Slot } from "@/lib/types";
import { LockBar } from "./LockBar";
import { Statement } from "./Statement";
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
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(20rem,28%)] lg:grid-rows-[auto_1fr] lg:content-start lg:items-start lg:gap-x-16 lg:px-8">
      <div className="flex items-center gap-4 px-5 pb-4 lg:col-start-2 lg:row-start-1 lg:block lg:px-0 lg:pt-8">
        <p className="big tabular shrink-0 text-5xl lg:text-8xl">+{RULES.bold}</p>
        <p className="min-w-0 wrap-break-word text-chalk-soft lg:mt-3 lg:text-lg">
          points if it comes true. {otherName} judges it after the race.
        </p>
      </div>
      <div className="min-w-0 px-5 pb-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:px-0 lg:pb-10">
        <Statement
          label="Your bold prediction"
          value={text}
          onValueChange={(next) => setStored(next ? JSON.stringify({ text: next }) : null)}
          placeholder="Someone starting outside the top ten finishes on the podium"
        />
      </div>
      <div className="contents lg:col-start-2 lg:row-start-2 lg:block">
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
      </div>
    </div>
  );
}
