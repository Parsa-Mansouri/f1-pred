"use client";

import Link from "next/link";
import { useState } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { ROW } from "./styles";

export function WeekendChooser({ weekends }: { weekends: { round: number; name: string; cancelled: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <BottomBar>
      <Button size="lg" onClick={() => setOpen(true)}>Choose a weekend</Button>
      <Sheet open={open} onOpenChange={setOpen} title="Choose a weekend">
        {weekends.length === 0 && <p className="text-chalk-soft">The calendar hasn&apos;t been fetched yet.</p>}
        <ul className="flex flex-col gap-1.5">
          {weekends.map((w) => (
            <li key={w.round}>
              <Link href={`/admin/weekend/${w.round}`} className={ROW} onClick={() => setOpen(false)}>
                <span className="display w-8 shrink-0 text-center text-2xl">{w.round}</span>
                <span className="min-w-0 flex-1 font-semibold wrap-break-word">{w.name}</span>
                {w.cancelled && <span className="text-sm text-chalk-soft">Cancelled</span>}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </BottomBar>
  );
}
