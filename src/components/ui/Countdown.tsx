"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cx } from "./cx";
import { Digits } from "./Digits";

export interface CountdownProps {
  /** ISO string or epoch milliseconds. */
  target: string | number;
  /** `Date.parse(serverNow) - Date.now()`, so a wrong phone clock does not matter. */
  serverOffsetMs?: number;
  /** What the time runs out on, for screen readers: "Qualifying locks". */
  label: string;
  doneLabel?: string;
  /** Called once when zero is reached. */
  onDone?: () => void;
  className?: string;
}

const subscribe = (notify: () => void) => {
  const timer = setInterval(notify, 250);
  return () => clearInterval(timer);
};
const clientNow = () => Math.floor(Date.now() / 1000) * 1000;
const serverNow = () => null;

const pad = (n: number) => String(n).padStart(2, "0");
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

export function Countdown({ target, serverOffsetMs = 0, label, doneLabel = "Locked", onDone, className }: CountdownProps) {
  const now = useSyncExternalStore(subscribe, clientNow, serverNow);
  const end = typeof target === "number" ? target : Date.parse(target);
  const left = now === null ? null : Math.max(0, Math.ceil((end - now - serverOffsetMs) / 1000));
  const done = left === 0;

  useEffect(() => {
    if (done) onDone?.();
    // Only the change to done matters, not a new callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const days = left === null ? 0 : Math.floor(left / 86400);
  const hours = left === null ? 0 : Math.floor(left / 3600) % 24;
  const minutes = left === null ? 0 : Math.floor(left / 60) % 60;
  const seconds = left === null ? 0 : left % 60;
  const clock = left === null ? "--:--:--" : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  // Changes at most once a minute, and a timer role is not announced on its own.
  const spoken =
    left === null
      ? label
      : done
        ? `${label}: ${doneLabel}`
        : left < 60
          ? `${label} in under a minute`
          : `${label} in ${[days && plural(days, "day"), hours && plural(hours, "hour"), plural(minutes, "minute")].filter(Boolean).join(", ")}`;

  return (
    <span role="timer" className={cx("display inline-block whitespace-nowrap", className)}>
      <span aria-hidden>
        {done ? (
          doneLabel
        ) : (
          <>
            {days > 0 && (
              <span className="mr-[0.3em]">
                <Digits value={days} />d
              </span>
            )}
            <Digits value={clock} />
          </>
        )}
      </span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
