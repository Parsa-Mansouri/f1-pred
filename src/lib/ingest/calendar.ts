/** OpenF1 meetings and sessions into the `ingest_sync_calendar` payload. */
import type { SessionKind } from "@/lib/types";
import type { OpenF1Meeting, OpenF1Session } from "./openf1";

export interface CalendarSession {
  kind: SessionKind;
  startsAt: string;
  endsAt: string;
  cancelled: boolean;
  sessionKey: number;
  /** OpenF1 files the race grid under qualifying, and the sprint grid under sprint qualifying. */
  gridSessionKey: number | null;
}
export interface CalendarWeekend {
  meetingKey: number;
  name: string;
  location: string;
  round: number;
  hasSprint: boolean;
  cancelled: boolean;
  sessions: CalendarSession[];
}

export const DEFAULT_MINUTES: Record<SessionKind, number> = { qualifying: 60, sprint: 60, race: 120 };
const KIND: Record<string, SessionKind> = { Qualifying: "qualifying", Sprint: "sprint", Race: "race" };

export function toCalendar(meetings: OpenF1Meeting[], sessions: OpenF1Session[]): CalendarWeekend[] {
  const weekends = meetings
    .filter((m) => !/testing/i.test(m.meeting_name))
    .map((m) => {
      const own = sessions.filter((s) => s.meeting_key === m.meeting_key);
      const key = (name: string) => own.find((s) => s.session_name === name)?.session_key ?? null;
      const list = own
        .filter((s) => Object.hasOwn(KIND, s.session_name))
        .map((s): CalendarSession => {
          const kind = KIND[s.session_name];
          const start = Date.parse(s.date_start);
          let end = Date.parse(s.date_end ?? "");
          if (!(end > start)) end = start + DEFAULT_MINUTES[kind] * 60_000;
          return {
            kind,
            startsAt: new Date(start).toISOString(),
            endsAt: new Date(end).toISOString(),
            cancelled: Boolean(m.is_cancelled || s.is_cancelled),
            sessionKey: s.session_key,
            gridSessionKey:
              kind === "race" ? key("Qualifying") : kind === "sprint" ? key("Sprint Qualifying") : null,
          };
        })
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      const cancelled = Boolean(m.is_cancelled) || (list.length > 0 && list.every((s) => s.cancelled));
      return { meeting: m, cancelled, sessions: list };
    })
    // A meeting with no race yet is left out, unless it has to be marked cancelled.
    .filter((w) => w.cancelled || w.sessions.some((s) => s.kind === "race"))
    // Cancelled weekends go after the live ones, so rounds stay unique.
    .sort(
      (a, b) =>
        Number(a.cancelled) - Number(b.cancelled) ||
        Date.parse(a.meeting.date_start) - Date.parse(b.meeting.date_start),
    );

  return weekends.map((w, i) => ({
    meetingKey: w.meeting.meeting_key,
    name: w.meeting.meeting_name,
    location: w.meeting.location,
    round: i + 1,
    hasSprint: w.sessions.some((s) => s.kind === "sprint"),
    cancelled: w.cancelled,
    sessions: w.sessions,
  }));
}
