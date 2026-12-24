"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Countdown } from "@/components/ui/Countdown";

/** A countdown that corrects for a wrong phone clock and reloads the page when it ends. */
export function LockCountdown({ target, serverNow, label, className }: {
  target: string;
  serverNow: string;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [offset] = useState(() => Date.parse(serverNow) - Date.now());
  return (
    <Countdown target={target} serverOffsetMs={offset} label={label} className={className} onDone={() => router.refresh()} />
  );
}
