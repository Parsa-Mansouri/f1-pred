"use client";

import { useEffect } from "react";
import { Notice } from "@/components/ui/Notice";
import type { Constructor, Driver } from "@/lib/types";
import { parseStored, store, useStored } from "./stored";

/** Once a pick is locked, on this phone or another, the unsent copy goes. */
export function ForgetDraft({ draft }: { draft: string }) {
  useEffect(() => store(draft, null), [draft]);
  return null;
}

/** After the deadline: what was chosen on this phone but never locked. */
export function UnsentDraft({ draft, drivers, constructors }: { draft: string; drivers: Driver[]; constructors: Constructor[] }) {
  const [stored] = useStored(draft);
  const saved = parseStored(stored);
  const name = (id: unknown) => {
    const d = drivers.find((x) => x.id === id);
    return d ? `${d.firstName} ${d.lastName}` : undefined;
  };
  const words =
    Array.isArray(saved.slots)
      ? saved.slots.flatMap((id, i) => (name(id) ? [`${i + 1}. ${name(id)}`] : [])).join(", ")
      : saved.kind === "team"
        ? constructors.find((c) => c.id === saved.constructorId)?.name
        : saved.kind === "other" || saved.kind === undefined && typeof saved.text === "string"
          ? String(saved.text ?? "")
          : name(saved.driverId);

  if (!words) return null;
  return (
    <div className="gutter pb-3">
      <Notice title="Chosen on this phone, but never locked">
        <span className="wrap-break-word">{words}</span>
      </Notice>
    </div>
  );
}
