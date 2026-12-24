import { describe, expect, it } from "vitest";
import { toCalendar } from "./calendar";
import { f1 } from "./fixtures";
import type { OpenF1Meeting, OpenF1Session } from "./openf1";

const meetings = f1<OpenF1Meeting>("meetings", 2027);
const sessions = f1<OpenF1Session>("sessions", 2027);

describe("toCalendar", () => {
  const calendar = toCalendar(meetings, sessions);

  it("skips testing and numbers rounds by date", () => {
    expect(calendar).toHaveLength(24);
    expect(calendar.map((w) => w.round)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(calendar[0]).toMatchObject({ name: "Bahrain Grand Prix", meetingKey: 1310, hasSprint: true, cancelled: false });
  });

  it("keeps only the three scored sessions and points grids at the right one", () => {
    const [first, second] = calendar;
    const key = (name: string) => sessions.find((s) => s.meeting_key === 1310 && s.session_name === name)!.session_key;
    expect(first.sessions.map((s) => [s.kind, s.gridSessionKey])).toEqual([
      ["sprint", key("Sprint Qualifying")],
      ["qualifying", null],
      ["race", key("Qualifying")],
    ]);
    expect(second.sessions.map((s) => s.kind)).toEqual(["qualifying", "race"]);
  });

  it("puts cancelled meetings after the live ones", () => {
    const changed = meetings.map((m) => (m.meeting_key === 1311 ? { ...m, is_cancelled: true } : m));
    const list = toCalendar(changed, sessions);
    expect(list.at(-1)).toMatchObject({ meetingKey: 1311, round: 24, cancelled: true });
    expect(list.at(-1)!.sessions.every((s) => s.cancelled)).toBe(true);
    expect(list[1]).toMatchObject({ meetingKey: 1312, round: 2 });
  });

  it("uses a default length when the end is not after the start", () => {
    const broken = sessions.map((s) => ({ ...s, date_end: s.date_start }));
    const race = toCalendar(meetings, broken)[0].sessions.find((s) => s.kind === "race")!;
    expect(Date.parse(race.endsAt) - Date.parse(race.startsAt)).toBe(120 * 60_000);
  });
});
