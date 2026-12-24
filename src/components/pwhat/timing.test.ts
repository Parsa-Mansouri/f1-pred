import { afterEach, describe, expect, it, vi } from "vitest";
import { msLeft, planRoll, resyncRoll, secondsLeft } from "./timing";

const SERVER = Date.parse("2027-04-01T12:00:00Z");
const iso = (ms: number) => new Date(SERVER + ms).toISOString();
const live = { rollNo: 1 as const, position: 7, startedAt: iso(0), answerBy: iso(6000) };

/** A request sent at 10 s on the phone's stopwatch that took `rtt` ms. */
const plan = (rtt: number, stamped = 0, options?: { spin?: boolean }) =>
  planRoll(live, iso(stamped), 10_000, 10_000 + rtt, options);

afterEach(() => vi.useRealTimers());

describe("planRoll", () => {
  it("spins for the rest of the second and offers a full five on a fast connection", () => {
    const clock = plan(200);
    expect(clock.opensAt - clock.receivedAt).toBe(800);
    expect(clock.endsAt - clock.opensAt).toBe(5000);
  });

  it("shortens the spin, not the answering time", () => {
    const clock = plan(1000);
    expect(clock.opensAt).toBe(clock.receivedAt);
    expect(clock.endsAt - clock.opensAt).toBe(5000);
  });

  it("never offers more than the server has left", () => {
    const clock = plan(2500);
    expect(clock.endsAt - clock.opensAt).toBe(3500);
    // Worst case the server stamped its clock the moment the request left.
    expect(clock.endsAt).toBeLessThanOrEqual(10_000 + 6000);
  });

  it("resumes with the time that is really left", () => {
    const clock = plan(100, 4000);
    expect(clock.endsAt - clock.opensAt).toBe(1900);
  });

  it("shows an expired roll as over", () => {
    const clock = plan(100, 6500);
    expect(msLeft(clock, clock.receivedAt)).toBe(0);
  });

  it("opens at once without a spin and still caps at five seconds", () => {
    const clock = plan(100, 0, { spin: false });
    expect(clock.opensAt).toBe(clock.receivedAt);
    expect(clock.endsAt - clock.opensAt).toBe(5000);
  });

  it("copes with a deadline that leaves less than five seconds", () => {
    const clock = planRoll({ ...live, answerBy: iso(2000) }, iso(0), 0, 100);
    expect(clock.opensAt).toBe(100);
    expect(clock.endsAt).toBe(2000);
  });

  it("ignores a phone clock that is minutes off", () => {
    const right = plan(300);
    for (const skew of [-7 * 60_000, 11 * 60_000]) {
      vi.useFakeTimers();
      vi.setSystemTime(SERVER + skew);
      expect(plan(300)).toEqual(right);
    }
  });

  it("settles only after the server is past its own cut-off, however slow the reply", () => {
    const clock = plan(3000);
    expect(clock.settleAt - clock.receivedAt).toBeGreaterThan(6000 + 1500);
  });
});

describe("resyncRoll", () => {
  it("only brings the end forward", () => {
    const first = plan(100);
    const later = planRoll(live, iso(3000), 13_000, 13_100);
    expect(resyncRoll(first, later).endsAt).toBeLessThanOrEqual(first.endsAt);
    expect(resyncRoll(later, first).endsAt).toBe(later.endsAt);
  });
});

describe("secondsLeft", () => {
  it("counts 5 down to 0", () => {
    expect([5000, 4001, 4000, 1, 0].map(secondsLeft)).toEqual([5, 5, 4, 1, 0]);
  });
});
