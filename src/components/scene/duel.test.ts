import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Duel, edgeOf, GAP } from "./duel";
import { LOCATIONS, placeFor, setOff } from "./places";
import { Track } from "./track";

const DT = 1 / 60;
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** The old way of placing a car, kept to show that this test catches the shaking. */
function old(track: Track, s: number) {
  const EDGE = edgeOf(track), line = (at: number) => Math.min(EDGE, Math.max(-EDGE, track.line(at)));
  const a = track.at(s, line(s)), b = track.at(s + 1.5, line(s + 1.5));
  return Math.atan2(b.z - a.z, b.x - a.x);
}

/** How often in a second the nose swings the other way by enough to see. */
function shakes(headings: number[]) {
  let count = 0, last = 0;
  for (let i = 2; i < headings.length; i++) {
    const swing = turn(headings[i - 1], headings[i]) - turn(headings[i - 2], headings[i - 1]);
    if (Math.abs(swing) < 0.0006) continue;
    if (last && Math.sign(swing) !== last) count++;
    last = Math.sign(swing);
  }
  return count / (headings.length * DT);
}

/** How hard the nose is jerked about, in degrees a frame. */
const jerk = (h: number[]) => Math.sqrt(h.slice(2).reduce((sum, _, i) => sum + (turn(h[i + 1], h[i + 2]) - turn(h[i], h[i + 1])) ** 2, 0) / h.length) * 57.3;

describe("duel", () => {
  it.each(LOCATIONS)("%s: two laps without shaking or touching", (location) => {
    const track = new Track(JSON.parse(readFileSync(`src/data/tracks/${placeFor(location).track}.json`, "utf8")));
    const duel = new Duel(track, setOff(track.data.start * track.step, track.data.length));
    const noses: number[][] = [[], []], before: number[] = [];
    let closest = Infinity, widest = 0, jolt = 0, drift = [0, 0];
    for (let t = 0; t < 180; t += DT) {
      duel.step(DT);
      const seats = [duel.mine, duel.theirs];
      seats.forEach((seat, i) => { const p = duel.place(seat); noses[i].push(Math.atan2(p.tz, p.tx)); widest = Math.max(widest, Math.abs(seat.x)); jolt = Math.max(jolt, Math.abs(seat.drift - drift[i]) / DT); });
      drift = seats.map((seat) => seat.drift);
      before.push(old(track, duel.mine.at));
      if (Math.abs(duel.mine.at - duel.theirs.at) < 5.7) closest = Math.min(closest, Math.abs(duel.mine.x - duel.theirs.x));
    }
    if (process.env.SHOW) console.log(location.padEnd(18), "old", shakes(before).toFixed(1), "new", noses.map((n) => shakes(n).toFixed(1)).join(" "),  "jerk", jerk(before).toFixed(3), noses.map((n) => jerk(n).toFixed(3)).join(" "), "gap", closest.toFixed(2), "edge", widest.toFixed(2), "jolt", jolt.toFixed(1));
    expect(Math.max(...noses.map(jerk)), "the road itself has a kink").toBeLessThan(0.1);
    expect(Math.max(...noses.map(shakes))).toBeLessThan(shakes(before) / 2);
    expect(closest).toBeGreaterThan(2.2);
    expect(closest).toBeLessThan(GAP * 3);
    expect(widest).toBeLessThan(edgeOf(track) + 0.3);
  });
});
