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
  // The clock isn't readable while prerendering, and Countdown shows no digits there anyway.
  const [offset] = useState(() => (typeof window === "undefined" ? 0 : Date.parse(serverNow) - Date.now()));
  return (
    <Countdown target={target} serverOffsetMs={offset} label={label} className={className} onDone={() => navigator.onLine && router.refresh()} />
  );
}
