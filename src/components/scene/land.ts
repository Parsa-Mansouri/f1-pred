/** The land around a circuit, and what may stand on it. No pictures here, so the tests can walk every track. */
import * as THREE from "three";
import type { Place } from "./places";
import type { Track } from "./track";

/** Smooth hills, roughly -1 to 1. */
const hills = (x: number, z: number) =>
  Math.sin(x * 0.0061 + 1.3) * Math.cos(z * 0.0072 - 0.4) * 0.6 + Math.sin(x * 0.017 + z * 0.013) * 0.25 + Math.sin(z * 0.031 - x * 0.021) * 0.15;
export const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Distances from the middle of the road: its edge, where the flat verge ends, the wall, and the end of the bank behind it. */
export function edges(track: Track, place: Place) {
  const city = place.ground === "city", { road } = track, wall = road + place.runoff;
  return { road, wall, flat: city ? wall + 1.5 : road + place.runoff * 0.48, bank: wall + (city ? 9 : 7), drop: city ? 0.3 : 1.6 };
}

/** How far the ground beside the road lies below it, `o` metres from the middle. */
export function dip(e: ReturnType<typeof edges>, o: number) {
  const lip = e.drop > 1 ? 0.12 : 0.02;
  return o <= e.road ? 0 : o <= e.flat ? lip * ((o - e.road) / (e.flat - e.road)) : lip + (e.drop - lip) * Math.min(1, (o - e.flat) / (e.bank - e.flat));
}

export interface Land {
  geometry: THREE.PlaneGeometry;
  /** Height of the drawn land. */
  floor(x: number, z: number): number;
  /** Metres into open water, below zero on dry land. */
  wet(x: number, z: number): number;
  /** Distance from the track, for each point of the geometry. */
  away: Float32Array;
  box: [number, number, number, number];
  lowest: number;
  sea: THREE.Vector3 | null;
}

export function buildLand(track: Track, place: Place, detail: number): Land {
  const { n, data } = track, c = data.centre, e = edges(track, place), margin = 1100;
  let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < n; i++) { minX = Math.min(minX, c[i * 3]); maxX = Math.max(maxX, c[i * 3]); minZ = Math.min(minZ, c[i * 3 + 2]); maxZ = Math.max(maxZ, c[i * 3 + 2]); }
  // Open water starts past the track's edge on that side.
  const sea = place.sea ? new THREE.Vector3(place.sea[0], 0, place.sea[1]).normalize() : null;
  let shore = -Infinity, lowest = Infinity;
  for (let i = 0; i < n; i++) { if (sea) shore = Math.max(shore, c[i * 3] * sea.x + c[i * 3 + 2] * sea.z); lowest = Math.min(lowest, c[i * 3 + 1]); }
  const wet = (x: number, z: number) => (sea ? x * sea.x + z * sea.z - shore - 55 : -Infinity);

  let near = 0;
  // The land follows the track's height nearby and rolls into its own hills further out.
  const shape = (x: number, z: number) => {
    let sum = 0, weight = 0, closest = Infinity;
    for (let i = 0; i < n; i += 3) {
      const d2 = (c[i * 3] - x) ** 2 + (c[i * 3 + 2] - z) ** 2, w = 1 / (d2 + 60) ** 2;
      sum += c[i * 3 + 1] * w;
      weight += w;
      if (d2 < closest) closest = d2;
    }
    near = Math.sqrt(closest);
    const out = wet(x, z);
    const y = sum / weight - e.drop * (1 - ramp(e.bank, e.bank + 14, near)) - 0.25 + (hills(x, z) * 26 * ramp(50, 620, near) + ramp(500, 1500, near) * 34) * place.relief * (sea ? 1 - ramp(-250, 0, out) : 1);
    return sea ? y + (lowest - 14 - y) * ramp(0, 40, out) : y;
  };

  const wide = maxX - minX + margin * 2, deep = maxZ - minZ + margin * 2;
  const cell = THREE.MathUtils.clamp(Math.sqrt((wide * deep) / (detail < 1 ? 30_000 : 65_000)), 10, 32), cols = Math.ceil(wide / cell), rows = Math.ceil(deep / cell);
  const geometry = new THREE.PlaneGeometry(cols * cell, rows * cell, cols, rows), left = (minX + maxX - cols * cell) / 2, back = (minZ + maxZ - rows * cell) / 2;
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const spots = geometry.attributes.position, away = new Float32Array(spots.count);
  for (let i = 0; i < spots.count; i++) { spots.setY(i, shape(spots.getX(i), spots.getZ(i))); away[i] = near; }

  /** The three corners under a point and how much each counts. */
  const under = (x: number, z: number): [number, number][] => {
    const gx = THREE.MathUtils.clamp((x - left) / cell, 0, cols - 0.001), gz = THREE.MathUtils.clamp((z - back) / cell, 0, rows - 0.001);
    const ix = Math.floor(gx), iz = Math.floor(gz), u = gx - ix, v = gz - iz, a = iz * (cols + 1) + ix, b = a + cols + 1;
    return u + v <= 1 ? [[a, 1 - u - v], [a + 1, u], [b, v]] : [[b + 1, u + v - 1], [b, 1 - u], [a + 1, 1 - v]];
  };
  const floor = (x: number, z: number) => under(x, z).reduce((y, [k, w]) => y + spots.getY(k) * w, 0);

  // A tile of land is wider than the road, so on a slope it can cut through it. Push it down wherever it would.
  for (let i = 0; i < n; i++) for (let o = -e.bank; o <= e.bank + 0.01; o += e.bank / 6) {
    const [x, y, z] = track.beside(i, track.clear(i, o)), over = floor(x, z) - (y - dip(e, Math.abs(o)) - 0.25);
    if (over > 0) for (const [k] of under(x, z)) spots.setY(k, spots.getY(k) - over);
  }
  geometry.computeVertexNormals();
  return { geometry, floor, wet, away, box: [minX, maxX, minZ, maxZ], lowest, sea };
}

/** Round patches already built on, so nothing stands inside anything else. */
export class Plots {
  private readonly cells = new Map<string, [number, number, number][]>();
  private readonly size = 40;
  free(x: number, z: number, r: number) {
    const [cx, cz] = [Math.floor(x / this.size), Math.floor(z / this.size)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, pr] of this.cells.get(`${cx + a} ${cz + b}`) ?? []) if (Math.hypot(px - x, pz - z) < pr + r) return false;
    return true;
  }
  take(x: number, z: number, r: number) {
    const key = `${Math.floor(x / this.size)} ${Math.floor(z / this.size)}`;
    this.cells.set(key, [...(this.cells.get(key) ?? []), [x, z, r]]);
  }
}

export interface Block { x: number; y: number; z: number; turn: number; wide: number; deep: number; high: number }

/** Where the buildings stand: rows along the streets first, then the rest of the town. */
export function layTown(track: Track, place: Place, land: Land, plots: Plots, detail: number, roll: () => number): Block[] {
  const blocks: Block[] = [], [low, high] = place.skyline!, { n } = track, e = edges(track, place), city = place.ground === "city";
  const add = (x: number, z: number, i: number, wide: number, deep: number, tall: number, least: number) => {
    const r = Math.max(wide, deep) / 2, k = track.wrap(i), [tx, tz] = [track.dir[k * 2], track.dir[k * 2 + 1]];
    if (land.wet(x, z) > -r - 6 || !plots.free(x, z, r)) return false;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].map(([a, b]) => [x + (tx * a * wide - tz * b * deep) / 2, z + (tz * a * wide + tx * b * deep) / 2]);
    if (corners.some(([cx, cz]) => track.nearest(cx, cz).d < least)) return false;
    plots.take(x, z, r);
    blocks.push({ x, y: Math.min(...corners.map(([cx, cz]) => land.floor(cx, cz))) - 1, z, turn: -Math.atan2(tz, tx), wide, deep, high: tall + 1 });
    return true;
  };
  const rows = place.streets ? (place.streets > 0.7 ? 3 : 2) : 0;
  for (let row = 0; row < rows; row++) for (const side of [-1, 1]) for (let i = 0; i < n;) {
    const wide = 15 + roll() * 11, deep = 12 + roll() * 7, off = e.wall + 5 + roll() * 4 + deep / 2 + row * 25;
    const [x, , z] = track.beside(i, side * off), built = roll() < place.streets! && Math.abs(track.data.bend[i]) * off < 0.8 && add(x, z, i, wide, deep, low + (high - low) * Math.min(1, roll() ** 2 * 0.7 + row * 0.15), e.wall + 3.5);
    i += built ? Math.ceil((wide + 2 + roll() * 6) / track.step) : 2;
  }
  const [minX, maxX, minZ, maxZ] = land.box, total = Math.round((city ? 380 : 170) * detail), spread = city ? 320 : 900;
  for (let made = 0, tries = 0; made < total && tries < total * 12; tries++) {
    const x = minX - spread + roll() * (maxX - minX + spread * 2), z = minZ - spread + roll() * (maxZ - minZ + spread * 2), share = roll() ** 2.2;
    const { d, i } = track.nearest(x, z);
    if (d < (city ? e.wall + 14 + share * 24 : 330)) continue;
    if (add(x, z, i, 17 + share * 12, 15 + share * 9, low + (high - low) * share, e.wall + 8)) made++;
  }
  return blocks;
}
