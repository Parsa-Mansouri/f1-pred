"use client";

import { Collapsible } from "@base-ui/react/collapsible";

export function LogDetail({ lines }: { lines: string[] }) {
  return (
    <Collapsible.Root>
      <Collapsible.Trigger className="rounded-plate min-h-11 text-sm underline underline-offset-4">
        {lines.length === 1 ? "What changed" : `What changed for ${lines.length} drivers`}
      </Collapsible.Trigger>
      <Collapsible.Panel render={<ul />} className="text-sm text-chalk-soft">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
