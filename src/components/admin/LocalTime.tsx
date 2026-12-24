"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

export const formatTime = (ms: number, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZoneName: "short", timeZone,
  }).format(ms);

/** A time in this phone's zone, with the zone named. Blank until the phone renders it. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(never, () => formatTime(Date.parse(iso)), () => null);
  return <time dateTime={iso}>{text ?? "\u00a0"}</time>;
}
