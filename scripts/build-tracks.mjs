// Turns raw laps in scripts/tracks (a closed loop of [lat, lon], [lat, lon, metres] or traced { metres }) into what the 3D scene
// drives on: src/data/tracks/<name>.json. Run: node scripts/build-tracks.mjs [name]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const STEP = 4; // metres between points
// Half the width of the road, from the real circuits.
const ROAD = {
  bahrain: 7, jeddah: 5.8, melbourne: 6.2, suzuka: 5.8, shanghai: 6.8, "miami-gardens": 6.4, montreal: 5.6, "monte-carlo": 4.9, portimao: 6.6, silverstone: 6.8, spielberg: 6, "spa-francorchamps": 5.8, budapest: 5.8, monza: 5.6, madrid: 6, baku: 5.4, istanbul: 6.8, "marina-bay": 5.8, austin: 6.8, "mexico-city": 6.2, "sao-paulo": 6.2, "las-vegas": 6.4, lusail: 6.4, "yas-marina": 6.4,
};
const GRIP = 34, BRAKE = 38, TOP = 88; // m/s2, m/s2, m/s
const mod = (i, n) => ((i % n) + n) % n;

const only = process.argv[2];
mkdirSync("src/data/tracks", { recursive: true });

// The circuits from above, for the small map.
const OUTLINES = "src/data/outlines.json", outlines = existsSync(OUTLINES) ? JSON.parse(readFileSync(OUTLINES, "utf8")) : {};

for (const file of readdirSync("scripts/tracks")) {
  const name = file.replace(".json", "");
  if (only && only !== name) continue;
  const HALF = ROAD[name] - 1.3; // how far the racing line may leave the centre
  const saved = JSON.parse(readFileSync(`scripts/tracks/${file}`, "utf8")), traced = saved.metres, raw = traced ?? saved;

  if (raw[0].length === 2) {
    for (let i = 0; i < raw.length; i += 90) {
      const part = raw.slice(i, i + 90);
      const url = `https://api.open-meteo.com/v1/elevation?latitude=${part.map((p) => p[0])}&longitude=${part.map((p) => p[1])}`;
      const { elevation } = await (await fetch(url, { signal: AbortSignal.timeout(20_000) })).json();
      part.forEach((p, k) => p.push(elevation[k]));
    }
    writeFileSync(`scripts/tracks/${file}`, JSON.stringify(raw));
  }

  const lat0 = raw.reduce((s, p) => s + p[0], 0) / raw.length;
  const lon0 = raw.reduce((s, p) => s + p[1], 0) / raw.length;
  const base = Math.min(...raw.map((p) => p[2]));
  // x is east, y is up, z is south.
  const P = traced ? raw.map(([e, no, h]) => [e, h - base, -no]) : raw.map(([lat, lon, h]) => [(lon - lon0) * 111_320 * Math.cos((lat0 * Math.PI) / 180), h - base, (lat0 - lat) * 110_990]);

  // A smooth closed curve through the points, then even spacing.
  const fine = [];
  P.forEach((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[mod(i + k, P.length)]);
    const knot = (p, q) => Math.max(1e-3, Math.hypot(q[0] - p[0], q[2] - p[2]) ** 0.5);
    const t1 = knot(a, b), t2 = t1 + knot(b, c), t3 = t2 + knot(c, d);
    for (let s = 0; s < 24; s++) {
      const t = t1 + ((t2 - t1) * s) / 24;
      fine.push([0, 1, 2].map((k) => {
        const A1 = (a[k] * (t1 - t) + b[k] * t) / t1;
        const A2 = (b[k] * (t2 - t) + c[k] * (t - t1)) / (t2 - t1);
        const A3 = (c[k] * (t3 - t) + d[k] * (t - t2)) / (t3 - t2);
        const B1 = (A1 * (t2 - t) + A2 * t) / t2;
        const B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1);
        return (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1);
      }));
    }
  });
  const at = [0];
  fine.forEach((p, i) => { const q = fine[mod(i + 1, fine.length)]; at.push(at[i] + Math.hypot(q[0] - p[0], q[2] - p[2])); });
  const length = at.at(-1), n = Math.round(length / STEP);
  let j = 0;
  let C = Array.from({ length: n }, (_, i) => {
    const s = (i * length) / n;
    while (at[j + 1] < s) j++;
    const f = (s - at[j]) / (at[j + 1] - at[j]), p = fine[j], q = fine[mod(j + 1, fine.length)];
    return p.map((v, k) => v + (q[k] - v) * f);
  });
  const smooth = (rounds, axes) => { for (let r = 0; r < rounds; r++) C = C.map((p, i) => p.map((v, k) => axes.includes(k) ? (C[mod(i - 1, n)][k] + 2 * v + C[mod(i + 1, n)][k]) / 4 : v)); };
  smooth(traced ? 8 : 12, [0, 2]);
  smooth(traced ? 60 : 260, [1]); // the height data is coarse; a race track has no steps

  const normal = C.map((_, i) => { const a = C[mod(i - 1, n)], b = C[mod(i + 1, n)], l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; });
  const off = new Float64Array(n);
  const on = (i) => [C[i][0] + normal[i][0] * off[i], C[i][2] + normal[i][1] * off[i]];
  // The racing line: the smoothest path that stays on the road, so wide in, clip the apex, wide out. Every second
  // point settles where the path around it bends least, over and over, then the points between are filled in.
  const m = n >> 1, O = new Float64Array(m), spot = (k) => { const i = mod(k, m) * 2, o = O[mod(k, m)]; return [C[i][0] + normal[i][0] * o, C[i][2] + normal[i][1] * o]; };
  for (let r = 0; r < 24_000; r++) for (let k = 0; k < m; k++) {
    const [a, b, c, d] = [spot(k - 2), spot(k - 1), spot(k + 1), spot(k + 2)], i = k * 2;
    // Mostly the least bend, with a little of the shortest way.
    const want = [0, 1].map((x) => 0.985 * (4 * (b[x] + c[x]) - a[x] - d[x]) / 6 + 0.015 * (b[x] + c[x]) / 2);
    const to = (want[0] - C[i][0]) * normal[i][0] + (want[1] - C[i][2]) * normal[i][1];
    O[k] = Math.max(-HALF, Math.min(HALF, O[k] + (to - O[k]) * 1.45));
  }
  for (let i = 0; i < n; i++) off[i] = i % 2 ? (O[mod(i >> 1, m)] + O[mod((i >> 1) + 1, m)]) / 2 : O[mod(i >> 1, m)];
  for (let r = 0; r < 6; r++) off.set(off.map((v, i) => (off[mod(i - 1, n)] + 2 * v + off[mod(i + 1, n)]) / 4));

  const bend = (get, w) => Array.from({ length: n }, (_, i) => {
    const a = get(mod(i - w, n)), b = get(i), c = get(mod(i + w, n));
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return (2 * cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1]));
  });
  const kLine = bend(on, 3), kTrack = bend((i) => [C[i][0], C[i][2]], 3);
  const v = kLine.map((k) => Math.min(TOP, Math.sqrt(GRIP / Math.max(1e-5, Math.abs(k)))));
  for (let lap = 0; lap < 2; lap++) {
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[mod(i + 1, n)] ** 2 + 2 * BRAKE * STEP));
    for (let i = 0; i < n; i++) { const p = v[mod(i - 1, n)]; v[i] = Math.min(v[i], Math.sqrt(p ** 2 + 2 * Math.max(1.5, 16 * (1 - (p / 95) ** 2)) * STEP)); }
  }

  // How far each side is free before another part of the track is closer: left, then right.
  const room = [-1, 1].map((side) => C.map((p, i) => {
    for (let o = 7; o < 60; o += 1.5) {
      const x = p[0] + normal[i][0] * side * o, z = p[2] + normal[i][1] * side * o;
      for (let j = 0; j < n; j++) {
        const arc = Math.min(mod(i - j, n), mod(j - i, n)) * STEP;
        if (arc > 50 && Math.hypot(C[j][0] - x, C[j][2] - z) < o && arc > Math.hypot(C[j][0] - p[0], C[j][2] - p[2]) * 1.7) return Math.round(o);
      }
    }
    return 60;
  }));
  // Where the track passes over itself: the point on the bridge.
  let cross;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (C[i][1] > C[j][1] && Math.min(mod(i - j, n), mod(j - i, n)) * STEP > 200) {
    const d = Math.hypot(C[i][0] - C[j][0], C[i][2] - C[j][2]);
    if (d < 4 && (!cross || d < cross.d)) cross = { d, i, j, high: C[i][1] - C[j][1] };
  }

  // A bridge needs headroom, which the smoothing takes away.
  if (cross && cross.high < 6) for (const [at, sign] of [[cross.i, 1], [cross.j, -1]]) C.forEach((p, i) => { const arc = Math.min(mod(i - at, n), mod(at - i, n)) * STEP; p[1] += sign * ((6 - cross.high) / 2) * Math.exp(-((arc / 55) ** 2)); });

  const r = (x, d) => Number(x.toFixed(d));
  writeFileSync(`src/data/tracks/${name}.json`, JSON.stringify({
    length: Math.round(length),
    road: ROAD[name],
    start: name === "portimao" ? n - 96 : 0,
    room,
    ...(cross && { bridge: cross.i }),
    centre: C.flatMap((p) => p.map((x) => r(x, 2))),
    line: [...off].map((x) => r(x, 2)),
    bend: kTrack.map((x) => r(x, 4)),
    speed: v.map((x) => r(x, 1)),
  }));
  const time = v.reduce((s, x) => s + length / n / x, 0);
  const points = C.filter((_, i) => i % 9 === 0).map((p) => [Math.round(p[0]), Math.round(p[2])]);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), pad = 40, [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  outlines[name] = { points, path: `M${points.map((p) => p.join(" ")).join("L")}Z`, box: `${x} ${y} ${Math.max(...xs) + pad - x} ${Math.max(...ys) + pad - y}` };
  if (cross) console.log(name, "crosses itself,", r(cross.high, 1), "m apart");
  const hs = C.map((p) => p[1]);
  console.log(name, `${Math.round(length)} m, ${n} points, height range ${r(Math.max(...hs) - Math.min(...hs), 1)} m, lap ${r(time, 1)} s, ${r(Math.min(...v) * 3.6, 0)} to ${r(Math.max(...v) * 3.6, 0)} km/h`);
}
writeFileSync(OUTLINES, JSON.stringify(outlines));
