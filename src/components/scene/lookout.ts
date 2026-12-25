/** Where a trackside camera can stand and still see the car all the way to it. */
import { edges } from "./land";
import type { Place } from "./places";
import type { Track } from "./track";

type Point = [number, number, number];

/** Whether a wall, a bank or a building stands between two points. */
export function hidden(track: Track, place: Place, eye: Point, car: Point): boolean {
  const e = edges(track, place), far = Math.hypot(car[0] - eye[0], car[2] - eye[2]), steps = Math.ceil(far / 5);
  for (let k = 1; k < steps; k++) {
    const [x, y, z] = eye.map((v, a) => v + ((car[a] - v) * k) / steps), { d, i } = track.nearest(x, z);
    const above = y - track.data.centre[i * 3 + 1];
    if (above < (d <= e.wall ? 0.15 : d < e.wall + 3 ? 1.4 : place.ground === "city" ? 14 : 4)) return true;
  }
  return false;
}

/** The best place between `near` and `far` metres ahead: beside a corner if one can be seen into. */
export function lookout(track: Track, place: Place, s: number, near: number, far: number, high: number): { s: number; eye: Point } | null {
  let best: { s: number; eye: Point } | null = null, most = 0;
  for (let d = near; d <= far; d += 20) for (const side of [-1, 1]) {
    const at = track.at(s + d), i = Math.round((s + d) / track.step), out = track.road + Math.min(5, place.runoff - 0.6);
    if (track.free(i, side) < out) continue;
    const q = track.at(s + d, side * out), eye: Point = [q.x, q.y + high, q.z];
    let seen = 0, tries = 0;
    for (let k = 0; k < d - 10; k += 14) { const c = track.at(s + k); tries++; if (!hidden(track, place, eye, [c.x, c.y + 0.6, c.z])) seen++; }
    const score = seen / tries < 0.9 ? 0 : 1 + Math.min(1, Math.abs(at.bend) * 40) + (at.bend * side < 0 ? 0.3 : 0);
    if (score > most) { most = score; best = { s: s + d, eye }; }
  }
  return best;
}
