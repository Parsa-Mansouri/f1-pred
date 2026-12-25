// Traces circuits from OpenF1 car positions (fastest qualifying laps) into scripts/tracks/<name>.json, as metres
// [east, north, height] starting at the finish line. Run once: node scripts/trace-tracks.mjs [name]
import { existsSync, writeFileSync } from "node:fs";

const SESSIONS = {
  bahrain: 10010, jeddah: 10018, melbourne: 11230, suzuka: 11249, shanghai: 11241, "miami-gardens": 11276, montreal: 11287,
  "monte-carlo": 11295, silverstone: 11322, spielberg: 11311, "spa-francorchamps": 11330, budapest: 11338, monza: 11357,
  madrid: 11365, baku: 11373, "marina-bay": 11384, austin: 11392, "mexico-city": 11400, "sao-paulo": 11408,
  "las-vegas": 11416, lusail: 11424, "yas-marina": 11432,
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function get(path) {
  for (let tries = 0; ; tries++) {
    await wait(2100); // thirty requests a minute
    const reply = await fetch(`https://api.openf1.org/v1/${path}`, { signal: AbortSignal.timeout(30_000) });
    if (reply.ok) return reply.json();
    if (tries === 3) throw new Error(`${reply.status} for ${path}`);
    await wait(8000);
  }
}

for (const [name, session] of Object.entries(SESSIONS)) {
  const file = `scripts/tracks/${name}.json`;
  if (process.argv[2] ? process.argv[2] !== name : existsSync(file)) continue;
  try {
    const laps = (await get(`laps?session_key=${session}`)).filter((l) => l.lap_duration && l.date_start).sort((a, b) => a.lap_duration - b.lap_duration);
    let best = [], least = 135; // the trace sometimes skips a beat on a straight
    for (const lap of laps.slice(0, 9)) {
      const from = new Date(lap.date_start), to = new Date(from.getTime() + lap.lap_duration * 1000);
      const spots = await get(`location?session_key=${session}&driver_number=${lap.driver_number}&date>=${from.toISOString()}&date<=${to.toISOString()}`);
      const points = [];
      for (const { x, y, z } of spots.sort((a, b) => (a.date < b.date ? -1 : 1))) {
        const p = [x / 10, y / 10, z / 10], q = points.at(-1);
        if ((x || y) && (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 3)) points.push(p);
      }
      const gap = Math.max(...points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
      if (gap < least) { least = gap; best = points; }
      if (least < 45) break;
    }
    if (!best.length) throw new Error("no unbroken lap");
    const [a, b] = [best[0], best.at(-1)];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 4) best.pop();
    writeFileSync(file, JSON.stringify({ metres: best }));
    const length = best.reduce((s, p, i) => { const q = best[(i + 1) % best.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0);
    console.log(name, best.length, "points", Math.round(least), "m widest gap,", Math.round(length), "m", laps[0].lap_duration, "s");
  } catch (error) { console.log(name, "FAILED", error.message); }
}
