/** Everything around the car: road, kerbs, gravel, walls, stands, trees, land and sky, built from the track data. */
import * as THREE from "three";
import { asphalt, blades, dice, grain, leaves, painted, translucent } from "./surfaces";
import type { Place } from "./places";
import { ROAD, type Track } from "./track";

/** Smooth hills, roughly -1 to 1. */
const hills = (x: number, z: number) =>
  Math.sin(x * 0.0061 + 1.3) * Math.cos(z * 0.0072 - 0.4) * 0.6 + Math.sin(x * 0.017 + z * 0.013) * 0.25 + Math.sin(z * 0.031 - x * 0.021) * 0.15;
const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

interface Strip { from: number; to: number; yFrom?: number; yTo?: number; tile?: number; where?: (i: number) => boolean;
  /** Measured from the racing line instead of the middle. */
  onLine?: boolean }

/** A strip that follows the track, from one offset to another (left is negative). */
function strip(track: Track, { from, to, yFrom = 0, yTo = 0, tile = 16, where, onLine }: Strip) {
  const { n } = track, v: number[] = [], uv: number[] = [], ix: number[] = [];
  const tiles = Math.round((n * track.step) / tile);
  for (let i = 0; i <= n; i++) {
    const l = onLine ? track.data.line[track.wrap(i)] : 0, keep = (o: number) => (onLine ? Math.max(-ROAD + 0.3, Math.min(ROAD - 0.3, l + o)) : track.clear(i, o));
    const a = track.beside(i, keep(from)), b = track.beside(i, keep(to));
    v.push(a[0], a[1] + yFrom, a[2], b[0], b[1] + yTo, b[2]);
    uv.push(0, (i / n) * tiles, 1, (i / n) * tiles);
    if (i < n && (!where || where(i))) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(ix);
  geometry.computeVertexNormals();
  return geometry;
}

export interface Light {
  sun: THREE.Vector3; sunColour: string; sunPower: number; high: string; low: string; haze: string;
  /** What the haze turns towards the sun. */
  glow: string;
  /** 0 clear, 1 covered, and the clouds' own colour. */
  clouds: number; cloud: string;
  /** Light from the whole sky. */
  fill: number;
  /** Floodlights and lit windows. */
  dark: boolean;
}

const from = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
export const LIGHTS: Record<Place["light"], Light> = {
  day: { sun: from(-0.55, 0.62, 0.56), sunColour: "#fff0d6", sunPower: 4.6, high: "#1f62b8", low: "#a9cdea", haze: "#b4cfe2", glow: "#fff1d8", clouds: 0.45, cloud: "#ffffff", fill: 0.42, dark: false },
  cloud: { sun: from(-0.45, 0.75, 0.48), sunColour: "#f4f1ea", sunPower: 3.1, high: "#6f8fb0", low: "#c3d0da", haze: "#c0ccd5", glow: "#e8edf0", clouds: 0.85, cloud: "#e9edf0", fill: 0.62, dark: false },
  dusk: { sun: from(-0.8, 0.2, 0.55), sunColour: "#ffb071", sunPower: 3.9, high: "#33446f", low: "#f0a672", haze: "#c99a86", glow: "#ffb67d", clouds: 0.5, cloud: "#f3b795", fill: 0.5, dark: true },
  // The floodlights, as one lamp high above.
  night: { sun: from(-0.3, 0.88, 0.36), sunColour: "#eef3ff", sunPower: 3.3, high: "#04070f", low: "#1c2740", haze: "#18213a", glow: "#1f2a44", clouds: 0.2, cloud: "#1a2338", fill: 0.6, dark: true },
};

export function buildSky(light: Light) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4000, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        high: { value: new THREE.Color(light.high) }, low: { value: new THREE.Color(light.low) },
        cloudy: { value: light.clouds }, cloudColour: { value: new THREE.Color(light.cloud) }, night: { value: light.high === LIGHTS.night.high ? 1 : 0 },
        sun: { value: light.sun }, sunColour: { value: new THREE.Color(light.sunColour) },
      },
      vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec3 d; uniform vec3 high, low, sun, sunColour, cloudColour; uniform float cloudy, night;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
        void main(){
          vec3 v = normalize(d); float up = max(v.y, 0.);
          vec3 c = mix(low, high, pow(up, .55));
          vec2 q = v.xz / (v.y + .12) * 1.4;
          float cloud = smoothstep(.74 - cloudy * .48, 1.04 - cloudy * .48, fbm(q)) * smoothstep(.02, .22, v.y);
          c = mix(c, cloudColour, cloud * .75);
          vec2 grid = vec2(atan(v.z, v.x) * 90., v.y * 160.); vec2 cell = floor(grid);
          float star = step(.985, h(cell)) * smoothstep(.35, .0, length(fract(grid) - .5)) * smoothstep(.12, .5, v.y);
          c += night * star * .7 * (1. - cloud);
          float s = max(dot(v, sun), 0.);
          c += sunColour * (pow(s, 1200.) * 12. + pow(s, 40.) * .25) * (1. - night);
          if (v.y < 0.) c = mix(low, mix(vec3(.36,.36,.26), low * .6, night), smoothstep(0., -.08, v.y));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  return sky;
}

export interface Scenery { group: THREE.Group; ground(x: number, z: number): number; startAt: number;
  /** Hides grass too far away to see. */
  near(x: number, z: number): void }

/** Colours for each kind of ground: land in three tones, the verge, the tufts in two, and how many tufts. */
const GROUND = {
  grass: { land: ["#6d8a3a", "#b09a52", "#47632c"], verge: "#7d9842", tufts: ["#7f9c42", "#c0ab62"], grown: 1 },
  dry: { land: ["#8a8a45", "#bda262", "#6b7338"], verge: "#9a9850", tufts: ["#a09a4c", "#cdb46d"], grown: 0.9 },
  sand: { land: ["#c9a877", "#d8bd90", "#b08e60"], verge: "#cdb084", tufts: ["#b3a062", "#c4a970"], grown: 0 },
  city: { land: ["#8d8f8c", "#9b9a94", "#7c7f7c"], verge: "#8f9296", tufts: ["#7f9c42", "#c0ab62"], grown: 0 },
};

/** Lets the page answer taps between the slow parts. */
const breathe = () => new Promise((done) => setTimeout(done));

export async function buildScenery(track: Track, detail: number, light: Light, place: Place): Promise<Scenery> {
  const city = place.ground === "city", WALL = city ? 10.5 : 20, look = GROUND[place.ground];
  const group = new THREE.Group(), roll = dice(22), { n, data } = track;
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = shadow;
    group.add(mesh);
    return mesh;
  };
  const corner = (i: number, reach: number, least: number) => {
    let most = 0;
    for (let k = -reach; k <= reach; k++) { const b = data.bend[track.wrap(i + k)]; if (Math.abs(b) > Math.abs(most)) most = b; }
    return Math.abs(most) > least ? Math.sign(most) : 0;
  };

  // The land follows the track's height nearby and rolls into its own hills further out.
  const c = data.centre;
  let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < n; i++) { minX = Math.min(minX, c[i * 3]); maxX = Math.max(maxX, c[i * 3]); minZ = Math.min(minZ, c[i * 3 + 2]); maxZ = Math.max(maxZ, c[i * 3 + 2]); }
  // Open water starts past the track's edge on that side.
  const sea = place.sea && from(place.sea[0], 0, place.sea[1]);
  let shore = -Infinity, lowest = Infinity;
  for (let i = 0; i < n; i++) { if (sea) shore = Math.max(shore, c[i * 3] * sea.x + c[i * 3 + 2] * sea.z); lowest = Math.min(lowest, c[i * 3 + 1]); }
  const wet = (x: number, z: number) => (sea ? x * sea.x + z * sea.z - shore - 55 : -Infinity);
  const under = data.bridge === undefined ? null : c.slice(data.bridge * 3, data.bridge * 3 + 3);
  let away = 0; // how far the last point asked about was from the track
  const ground = (x: number, z: number) => {
    let sum = 0, weight = 0, near = Infinity;
    for (let i = 0; i < n; i += 3) {
      const d2 = (c[i * 3] - x) ** 2 + (c[i * 3 + 2] - z) ** 2, w = 1 / (d2 + 60) ** 2;
      sum += c[i * 3 + 1] * w;
      weight += w;
      if (d2 < near) near = d2;
    }
    const d = Math.sqrt(near), out = wet(x, z);
    away = d;
    let y = sum / weight - 1.5 * (1 - ramp(20, 34, d)) - 0.25 + (hills(x, z) * 26 * ramp(50, 620, d) + ramp(500, 1500, d) * 34) * place.relief * (sea ? 1 - ramp(-250, 0, out) : 1);
    if (under) y -= 7 * (1 - ramp(22, 60, Math.hypot(x - under[0], z - under[2])));
    return sea ? y + (lowest - 14 - y) * ramp(0, 40, out) : y;
  };
  // After dark the floodlights only reach so far.
  const lit = (d: number) => (light.high === LIGHTS.night.high ? 1 - 0.9 * ramp(24, 150, d) : 1);
  const cell = 13, margin = 1100, cols = Math.ceil((maxX - minX + margin * 2) / cell), rows = Math.ceil((maxZ - minZ + margin * 2) / cell);
  const land = new THREE.PlaneGeometry(cols * cell, rows * cell, cols >> 1, rows >> 1);
  land.rotateX(-Math.PI / 2);
  land.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const spots = land.attributes.position, shade = new Float32Array(spots.count * 3), tone = new THREE.Color();
  const [green, dry, scrub] = look.land.map((x) => new THREE.Color(x));
  for (let i = 0; i < spots.count; i++) {
    const x = spots.getX(i), z = spots.getZ(i);
    spots.setY(i, ground(x, z));
    const patch = Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2) * 0.5 + 0.5;
    tone.copy(green).lerp(dry, patch * 0.75).lerp(scrub, roll() * 0.35);
    tone.multiplyScalar(lit(away)).toArray(shade, i * 3);
  }
  land.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  land.computeVertexNormals();
  const size = detail < 1 ? 256 : 512, turf = grain(size, 24, 150, 2.4, 5), stones = grain(size, 48, 210, 4, 9);
  const tiled = (g: { map: THREE.Texture; normalMap: THREE.Texture }, u: number, v: number) => {
    const [map, normalMap] = [g.map.clone(), g.normalMap.clone()];
    map.repeat.set(u, v);
    normalMap.repeat.set(u, v);
    return { map, normalMap };
  };
  const field = turf.map.clone();
  field.repeat.set(cols * cell / 11, rows * cell / 11);
  // Drawn after the things in front of it, so hidden parts cost nothing.
  put(land, new THREE.MeshLambertMaterial({ map: field, vertexColors: true })).renderOrder = 5;

  if (sea) {
    const water = put(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: light.dark ? "#0a1a2c" : "#1d6a8c", roughness: 0.12, metalness: 0.35, normalMap: tiled(turf, 220, 220).normalMap, normalScale: new THREE.Vector2(0.25, 0.25) }));
    water.position.set((minX + maxX) / 2, lowest - 5, (minZ + maxZ) / 2);
    water.renderOrder = 6;
  }

  await breathe();
  // Road, with the rubbered-in line darker and white edges.
  put(strip(track, { from: -ROAD, to: ROAD, tile: 13 }), new THREE.MeshStandardMaterial({ ...asphalt(size * 2), normalScale: new THREE.Vector2(0.35, 0.35) }));

  // Rubber laid down where the cars really go: a dark band along the racing line, darkest under the wheels.
  const rubber = painted(128, 256, (pen) => {
    for (let x = 0; x < 128; x++) {
      const u = x / 127, wheel = (at: number) => Math.exp(-(((u - at) / 0.09) ** 2)), a = 0.42 * Math.exp(-(((u - 0.5) / 0.24) ** 2)) + 0.3 * (wheel(0.33) + wheel(0.67));
      pen.fillStyle = `rgb(12 13 15 / ${Math.min(0.8, a)})`;
      pen.fillRect(x, 0, 1, 256);
    }
  });
  put(strip(track, { from: -2.4, to: 2.4, yFrom: 0.012, yTo: 0.012, tile: 20, onLine: true }), new THREE.MeshStandardMaterial({ map: rubber, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 })).renderOrder = 7;

  await breathe();
  const kerb = painted(64, 256, (pen) => { pen.fillStyle = "#c8202b"; pen.fillRect(0, 0, 64, 256); pen.fillStyle = "#f3f3f0"; pen.fillRect(0, 128, 64, 128); });
  const kerbs = new THREE.MeshStandardMaterial({ map: kerb, roughness: 0.9 });
  const verge = new THREE.MeshStandardMaterial({ ...tiled(turf, 1.4, 1), color: look.verge, roughness: 1, ...(city && { map: stones.map.clone() }) });
  const sand = new THREE.MeshStandardMaterial({ ...tiled(stones, 2.6, 2), color: "#d1b27a", roughness: 1, normalScale: new THREE.Vector2(1.6, 1.6) });
  const wall = painted(256, 64, (pen) => {
    pen.fillStyle = "#c3c9ce"; pen.fillRect(0, 0, 256, 64);
    pen.fillStyle = "#8b9299"; [15, 31, 47].forEach((y) => pen.fillRect(0, y, 256, 3));
    pen.fillRect(0, 0, 5, 64);
  });
  wall.rotation = Math.PI / 2;
  const armco = new THREE.MeshStandardMaterial({ map: wall, roughness: 0.45, metalness: 0.45, side: THREE.DoubleSide });

  const fence = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, color: light.dark ? "#8b97a5" : "#4b545d", opacity: 0.55,
    map: painted(128, 128, (pen) => { pen.strokeStyle = "#fff"; pen.lineWidth = 2; for (let k = 0; k <= 128; k += 16) { pen.moveTo(k, 0); pen.lineTo(k, 128); pen.moveTo(0, k); pen.lineTo(128, k); } pen.stroke(); pen.fillStyle = "#fff"; pen.fillRect(0, 0, 128, 7); }),
  });
  const foot = new THREE.MeshBasicMaterial({ color: "#10150c", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  for (const side of [-1, 1]) {
    const order = (a: number, b: number) => (side < 0 ? { from: -b, to: -a } : { from: a, to: b });
    const lift = (a: number, b: number) => (side < 0 ? { yFrom: b, yTo: a } : { yFrom: a, yTo: b });
    const isKerb = (i: number) => corner(i, 5, 0.0052) !== 0;
    const isSand = (i: number) => corner(i, 12, 0.0052) === -side;
    put(strip(track, { ...order(ROAD, ROAD + 1.5), ...lift(0.015, 0.1), tile: 4, where: isKerb }), kerbs);
    put(strip(track, { ...order(ROAD, 13), ...lift(-0.02, city ? -0.02 : -0.12), tile: 9 }), verge);
    put(strip(track, { ...order(13, 27), ...lift(city ? -0.02 : -0.12, city ? -0.3 : -1.6), tile: 9, where: (i) => city || !isSand(i) }), verge);
    if (!city)     put(strip(track, { ...order(13, 27), ...lift(-0.12, -1.6), tile: 9, where: isSand }), sand);
    // The wall stops where another part of the track runs close by.
    const clear = (i: number) => track.free(i, side) > WALL;
    const barrier = strip(track, { from: side * WALL, to: side * WALL, yFrom: city ? -0.2 : -0.9, yTo: city ? 1 : 0.45, tile: 8, where: clear });
    put(barrier, armco).castShadow = true;
    // A dark line where the wall meets the ground.
    if (city) put(strip(track, { from: side * (WALL + 0.1), to: side * (WALL + 0.1), yFrom: 1, yTo: 3.6, tile: 4, where: clear }), fence, false).renderOrder = 8;
    put(strip(track, { from: side * (WALL - 0.8), to: side * WALL, yFrom: city ? 0 : -0.7, yTo: city ? -0.01 : -0.76, tile: 8, where: clear }), foot, false).renderOrder = 6;
  }

  await breathe();
  // The start line sits on the main straight, with the pits on the right and a stand on the left.
  const start = track.wrap(data.start);
  const putAt = (object: THREE.Object3D, i: number, offset: number, y = 0) => {
    const p = track.beside(i, offset), k = track.wrap(i);
    object.position.set(p[0], p[1] + y, p[2]);
    object.rotation.y = -Math.atan2(track.dir[k * 2 + 1], track.dir[k * 2]);
    object.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    group.add(object);
  };
  const white = new THREE.MeshStandardMaterial({ color: "#eef0f1", roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: "#3a4149", roughness: 0.5, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: "#27323d", roughness: 0.12, metalness: 0.7 });
  const box = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    return mesh;
  };
  const chequer = painted(128, 32, (pen) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { pen.fillStyle = (x + y) % 2 ? "#111" : "#f4f4f4"; pen.fillRect(x * 8, y * 8, 8, 8); } }, false);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1.6, ROAD * 2 - 0.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chequer, roughness: 0.8 }));
  chequer.rotation = Math.PI / 2;
  chequer.center.set(0.5, 0.5);
  putAt(line, start, 0, 0.02);
  const gantry = new THREE.Group();
  gantry.add(box(0.5, 7, 0.5, steel, 0, 3.5, -17), box(0.5, 7, 0.5, steel, 0, 3.5, 17), box(1, 1.3, 34, steel, 0, 7, 0));
  putAt(gantry, start + 2, 0);

  const crowd = painted(512, 256, (pen) => {
    pen.fillStyle = "#56606b"; pen.fillRect(0, 0, 512, 256);
    const shirts = ["#e8e6df", "#c8332b", "#1f5fae", "#f0a51f", "#22303c", "#0b6b4f", "#e2622b", "#d9d9d9"];
    for (let y = 6; y < 256; y += 16) for (let x = 2; x < 512; x += 8) if (roll() > 0.18) {
      pen.fillStyle = shirts[Math.floor(roll() * shirts.length)]; pen.fillRect(x, y + 4, 6, 9);
      pen.fillStyle = "#c99a78"; pen.fillRect(x + 1.5, y, 3, 4);
    }
  });
  const people = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1 });
  const stand = () => {
    const g = new THREE.Group(), seats = new THREE.Mesh(new THREE.PlaneGeometry(38, 15), people);
    seats.rotation.x = -Math.PI / 2 + 0.52;
    seats.position.set(0, 4.9, -5);
    g.add(seats, box(38, 1.6, 0.3, white, 0, 0.6, 1.6), box(38, 9.5, 0.4, white, 0, 4.2, -11.8), box(39, 0.35, 15, white, 0, 12.4, -6));
    for (const x of [-18, -6, 6, 18]) g.add(box(0.35, 12.4, 0.35, steel, x, 6.2, -11.5));
    return g;
  };
  // Where there's no room on one side they swap, or stay away.
  const roomy = (i: number, side: number, far: number) => [-6, 0, 6].every((d) => track.free(i + d, side) > far);
  const pits = roomy(start, 1, 42) ? 1 : -1, face = (g: THREE.Object3D, turned: boolean) => { if (turned) g.rotation.y = Math.PI; const holder = new THREE.Group(); holder.add(g); return holder; };
  for (let k = -3; k <= 3; k++) if (roomy(start + k * 10, -pits, 40)) putAt(face(stand(), pits < 0), start + k * 10, -pits * (city ? 16 : 27));
  for (let i = 0; i < n; i += 4) {
    const turn = corner(i, 2, 0.011);
    if (turn && corner(i - 4, 2, 0.011) !== turn && i % 8 === 0) {
      if (roomy(i, -turn, 46)) putAt(face(stand(), turn < 0), i, -turn * (city ? 20 : 31));
    }
  }
  for (let k = -5; k <= 5; k++) if (roomy(start + (k * 6.6 | 0), pits, 42)) {
    const g = new THREE.Group();
    g.add(box(26, 5, 12, white, 0, 2.5, 6), box(26.4, 3.6, 10, glass, 0, 7, 6.5), box(27, 0.5, 14, white, 0, 9.1, 5.5));
    for (const x of [-9.5, -3.2, 3.2, 9.5]) g.add(box(5.2, 3.6, 0.3, glass, x, 1.8, -0.05));
    putAt(face(g, pits < 0), start + (k * 6.6 | 0), pits * (city ? 19 : 31));
  }
  const boards = ["#0b6b4f", "#e2622b", "#141a21", "#f3f5f6"].map((back, i) => new THREE.MeshStandardMaterial({
    roughness: 0.6,
    map: painted(512, 64, (pen) => {
      pen.fillStyle = back; pen.fillRect(0, 0, 512, 64);
      pen.fillStyle = i === 3 ? "#141a21" : "#ffffff"; pen.font = "800 46px Archivo, Arial, sans-serif"; pen.textBaseline = "middle"; pen.textAlign = "center";
      [128, 384].forEach((x) => pen.fillText("P22", x, 34));
    }, false),
  }));
  for (let i = 0; i < n; i += 5) {
    const side = roll() > 0.5 ? 1 : -1;
    if (roll() < 0.42 && track.free(i, side) > WALL + 1) {
      const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.2), boards[Math.floor(roll() * 4)]);
      if (side > 0) board.rotation.y = Math.PI;
      const holder = new THREE.Group();
      holder.add(board);
      putAt(holder, i, side * (WALL - 0.2), city ? 0.4 : 0.35);
    }
  }

  await breathe();
  if (data.bridge !== undefined) {
    // The upper road's deck, so it isn't a sheet of paper from below.
    const near = (i: number) => Math.abs(((i - data.bridge! + n * 1.5) % n) - n / 2) < 9;
    const deck = new THREE.MeshStandardMaterial({ color: "#a9afb4", roughness: 0.85, side: THREE.DoubleSide });
    for (const side of [-1, 1]) put(strip(track, { from: side * ROAD, to: side * ROAD, yFrom: -1.1, yTo: 0.9, where: near }), deck).castShadow = true;
    put(strip(track, { from: -ROAD, to: ROAD, yFrom: -1.1, yTo: -1.1, where: near }), deck);
  }
  if (place.skyline) group.add(buildCity(track, place, light, detail, roll, ground, wet, [minX, maxX, minZ, maxZ], start));
  if (light.dark) group.add(buildLamps(track, WALL, detail));

  await breathe();
  // Trees and low scrub, in clumps.
  const count = Math.round(({ pine: 1500, round: 1700, fir: 2600, palm: 420, none: 0 })[place.trees] * detail * (city ? 0.35 : THREE.MathUtils.clamp(((maxX - minX) * (maxZ - minZ)) / 900_000, 0.9, 1.7))), at = new THREE.Object3D();
  // A crown is a cluster of leafy cards, lit as if it were one round shape.
  const cards = detail < 1 ? 9 : 17, cv: number[] = [], cn: number[] = [], cu: number[] = [], ci: number[] = [];
  for (let k = 0; k < cards; k++) {
    const a = k * 2.4, h = (k / (cards - 1)) * 1.5 - 0.62, r = Math.sqrt(Math.max(0, 1 - h * h)) * 0.55;
    const middle = new THREE.Vector3(Math.cos(a) * r, h * 0.62, Math.sin(a) * r);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(roll() * 1.6 - 0.8, roll() * 6.28, roll() * 0.8 - 0.4));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => {
      const p = new THREE.Vector3(x * 0.72, y * 0.62, 0).applyQuaternion(turn).add(middle), out = p.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize();
      cv.push(p.x, p.y, p.z);
      cn.push(out.x, out.y, out.z);
      cu.push((x + 1) / 2, (y + 1) / 2);
    });
    ci.push(...[0, 1, 2, 0, 2, 3].map((q) => q + k * 4));
  }
  const crownShape = new THREE.BufferGeometry();
  crownShape.setAttribute("position", new THREE.Float32BufferAttribute(cv, 3));
  crownShape.setAttribute("normal", new THREE.Float32BufferAttribute(cn, 3));
  crownShape.setAttribute("uv", new THREE.Float32BufferAttribute(cu, 2));
  crownShape.setIndex(ci);
  const crowns = new THREE.InstancedMesh(crownShape, translucent(new THREE.MeshLambertMaterial({ map: leaves(4), color: new THREE.Color(1.15, 1.15, 1.05), alphaTest: 0.45, side: THREE.DoubleSide }), light.sun, 0.9), count);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 6), new THREE.MeshLambertMaterial({ color: "#6d5744" }), count);
  const leaf = (place.trees === "fir" ? ["#24402a", "#42603a"] : ["#4a6b2f", "#7d9a45"]).map((x) => new THREE.Color(x));
  let made = 0;
  for (let tries = 0; made < count && tries < count * 14; tries++) {
    let x = minX - 420 + roll() * (maxX - minX + 840), z = minZ - 420 + roll() * (maxZ - minZ + 840);
    // Half of them stand along the track, where the cameras are.
    if (tries % 2) [x, , z] = track.beside(Math.floor(roll() * n), (roll() < 0.5 ? -1 : 1) * (30 + roll() ** 1.6 * 170));
    if (Math.sin(x * 0.019 + 2) + Math.cos(z * 0.023 - x * 0.007) + roll() * 1.1 < 0.75) continue;
    const { d, i } = track.nearest(x, z);
    if (d < (city ? 16 : 32) || wet(x, z) > -8 || (d < 75 && Math.abs(((i - start + n * 1.5) % n) - n / 2) < 60)) continue;
    const tall = roll() > (place.trees === "pine" ? 0.45 : place.trees === "palm" ? 0 : 0.2), y = ground(x, z);
    // Trunk height, crown width, crown height as a share of its width.
    const [h, w, squash] = !tall ? [0.4, 1.2 + roll() * 1.3, 0.7] : ({
      pine: () => [5 + roll() * 4, 2.6 + roll() * 1.8, 0.5], round: () => [2.6 + roll() * 1.6, 3 + roll() * 2.2, 1],
      fir: () => [4.5 + roll() * 2.5, 2 + roll() * 1.1, 2.9], palm: () => [6 + roll() * 4, 2.1 + roll() * 0.7, 0.32], none: () => [0, 0, 0],
    })[place.trees]();
    at.position.set(x, y + h + w * 0.25, z);
    at.rotation.set(0, roll() * 6.28, 0);
    at.scale.set(w, w * squash, w);
    at.updateMatrix();
    crowns.setMatrixAt(made, at.matrix);
    crowns.setColorAt(made, tone.copy(leaf[0]).lerp(leaf[1], roll()).multiplyScalar(lit(d)));
    at.position.y = y + h / 2;
    at.scale.set(1, h, 1);
    at.updateMatrix();
    trunks.setMatrixAt(made++, at.matrix);
  }
  crowns.count = trunks.count = made;
  // Split by place, so only the ones in view are drawn.
  const areas = (all: THREE.InstancedMesh, key: (x: number, z: number, i: number) => string | number) => {
    const m = new THREE.Matrix4(), sorted = new Map<string | number, number[]>();
    for (let i = 0; i < all.count; i++) {
      all.getMatrixAt(i, m);
      const k = key(m.elements[12], m.elements[14], i);
      if (!sorted.has(k)) sorted.set(k, []);
      sorted.get(k)!.push(i);
    }
    return [...sorted.values()].map((list) => {
      const part = new THREE.InstancedMesh(all.geometry, all.material, list.length);
      list.forEach((from, to) => {
        all.getMatrixAt(from, m);
        part.setMatrixAt(to, m);
        if (all.instanceColor) { all.getColorAt(from, tone); part.setColorAt(to, tone); }
      });
      part.computeBoundingSphere();
      group.add(part);
      return part;
    });
  };
  const patch = (x: number, z: number) => `${Math.floor(x / 260)} ${Math.floor(z / 260)}`;
  areas(crowns, patch).forEach((part) => (part.castShadow = true));
  areas(trunks, patch);

  await breathe();
  // Real tufts beside the road, where the cameras stand.
  const tufts = Math.round(34_000 * detail * look.grown), quad = new THREE.PlaneGeometry(0.85, 0.42).translate(0, 0.17, 0), cross = quad.clone().rotateY(Math.PI / 2);
  const blade = new THREE.BufferGeometry();
  for (const key of ["position", "uv"] as const) {
    const [q, r] = [quad.attributes[key], cross.attributes[key]];
    blade.setAttribute(key, new THREE.Float32BufferAttribute([...q.array, ...r.array], q.itemSize));
  }
  blade.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 24 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  blade.setIndex([...quad.index!.array, ...[...cross.index!.array].map((i) => i + 4)]);
  const tuftGrass = new THREE.InstancedMesh(blade, translucent(new THREE.MeshLambertMaterial({ map: blades(6), color: new THREE.Color(1.25, 1.25, 1.1), alphaTest: 0.4, side: THREE.DoubleSide }), light.sun, 0.5), tufts);
  const [short, straw] = look.tufts.map((x) => new THREE.Color(x));
  const patchGrass = (x: number, z: number) => `${Math.floor(x / 60)} ${Math.floor(z / 60)}`;
  for (let k = 0; k < tufts; k++) {
    const i = Math.floor(roll() * n), side = roll() > 0.5 ? 1 : -1, far = 8.4 + roll() ** 1.3 * 11, h = corner(i, 12, 0.0052) === -side && far > 12.5 ? 0 : 0.55 + roll() * 0.9;
    if (track.free(i, side) < far + 1) { tuftGrass.setMatrixAt(k, at.matrix.makeScale(0, 0, 0)); continue; }
    const [x, y, z] = track.beside(i, side * far), [x2, y2, z2] = track.beside(i + 1, side * far), t = roll();
    at.position.set(x + (x2 - x) * t, y + (y2 - y) * t - 0.14 - Math.max(0, far - 13) * 0.105, z + (z2 - z) * t);
    at.rotation.set(0, roll() * 6.28, 0);
    at.scale.setScalar(h);
    at.updateMatrix();
    tuftGrass.setMatrixAt(k, at.matrix);
    tuftGrass.setColorAt(k, tone.copy(short).lerp(straw, roll() ** 2));
  }
  const lawns = areas(tuftGrass, patchGrass);

  await breathe();
  return { group, ground, startAt: start * track.step, near(x, z) {
    for (const lawn of lawns) { const s = lawn.boundingSphere!; lawn.visible = Math.hypot(s.center.x - x, s.center.z - z) < 150; }
  } };
}

/** Blocks around a street circuit, or a skyline behind a park. Windows are lit after dark. */
function buildCity(track: Track, place: Place, light: Light, detail: number, roll: () => number, ground: (x: number, z: number) => number, wet: (x: number, z: number) => number, [minX, maxX, minZ, maxZ]: number[], start: number) {
  const group = new THREE.Group(), city = place.ground === "city", [low, high] = place.skyline!, n = track.n;
  const walls = place.track === "monte-carlo" ? ["#e8cfa8", "#dfb48c", "#f0e3cb"] : ["#c9cdd0", "#9aa7b3", "#d8d2c6"];
  const kinds = walls.map((wall, k) => {
    const window = (lit: boolean) => painted(128, 128, (pen) => {
      pen.fillStyle = lit ? "#000" : wall; pen.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const on = roll() < 0.42;
        pen.fillStyle = lit ? (on ? ["#ffd9a0", "#fff0d2", "#bcd4ff"][Math.floor(roll() * 3)] : "#000") : k === 1 ? "#4d6272" : "#59646d";
        pen.fillRect(x * 32 + (k === 1 ? 2 : 8), y * 32 + 6, k === 1 ? 28 : 16, 20);
      }
    });
    return new THREE.MeshStandardMaterial({ map: window(false), roughness: k === 1 ? 0.3 : 0.85, metalness: k === 1 ? 0.3 : 0, ...(light.dark && { emissive: "#ffffff", emissiveMap: window(true), emissiveIntensity: 0.9 }) });
  });
  const at = new THREE.Object3D(), total = Math.round((city ? 420 : 170) * detail), spread = city ? 260 : 900;
  // A few block shapes, each with its own window spacing, so nothing stretches.
  const shapes = kinds.flatMap((material) => [0.25, 0.6, 1].map((share) => {
    const h = low + (high - low) * share, w = 16 + share * 10, d = 14 + share * 8, shape = new THREE.BoxGeometry(w, h, d).translate(0, h / 2 - 3, 0), uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round((i < 8 ? d : w) / 13), i >= 8 && i < 16 ? 0.01 : uv.getY(i) * Math.round(h / 13));
    return { mesh: new THREE.InstancedMesh(shape, material, total), size: Math.hypot(w, d) / 2, share, count: 0 };
  }));
  for (let made = 0, tries = 0; made < total && tries < total * 12; tries++) {
    const x = minX - spread + roll() * (maxX - minX + spread * 2), z = minZ - spread + roll() * (maxZ - minZ + spread * 2);
    const { d, i } = track.nearest(x, z), tall = roll() ** 2.2, shape = shapes[Math.floor(roll() * 3) * 3 + (tall > 0.55 ? 2 : tall > 0.2 ? 1 : 0)];
    // Tall ones stand further back, and nothing blocks the pits.
    if (d < (city ? 13 + shape.share * 22 : 330) + shape.size || wet(x, z) > -shape.size || (d < 80 && Math.abs(((i - start + n * 1.5) % n) - n / 2) < 60)) continue;
    at.position.set(x, ground(x, z), z);
    at.rotation.y = -Math.atan2(track.dir[i * 2 + 1], track.dir[i * 2]);
    at.scale.set(0.85 + roll() * 0.4, 0.85 + roll() * 0.3, 1);
    at.updateMatrix();
    shape.mesh.setMatrixAt(shape.count++, at.matrix);
    made++;
  }
  for (const { mesh, count } of shapes) { mesh.count = count; mesh.receiveShadow = true; if (count) { mesh.computeBoundingSphere(); group.add(mesh); } }
  return group;
}

/** Floodlights along the track: a mast, a bright head and its glow. */
function buildLamps(track: Track, wall: number, detail: number) {
  const group = new THREE.Group(), gap = Math.round(52 / track.step), spots: [number, number][] = [];
  for (let i = 0; i < track.n; i += gap) { const side = (i / gap) % 2 ? 1 : -1; for (const s of [side, -side]) if (track.free(i, s) > wall + 3) { spots.push([i, s]); break; } }
  const mast = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 13, 6).translate(0, 6, 0), new THREE.MeshLambertMaterial({ color: "#4b545e" }), spots.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.7, 0.25), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.2, 5.6), fog: false }), spots.length);
  const glow = painted(64, 64, (pen) => { const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgb(255 255 255 / 0.9)"); g.addColorStop(0.2, "rgb(210 225 255 / 0.28)"); g.addColorStop(1, "rgb(180 200 255 / 0)"); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64); }, false);
  const at = new THREE.Object3D(), halo = new Float32Array(spots.length * 3);
  spots.forEach(([i, side], k) => {
    const [x, y, z] = track.beside(i, side * (wall + 2)), [tx, , tz] = track.beside(i, 0);
    at.position.set(x, y, z);
    at.rotation.set(0, 0, 0);
    at.updateMatrix();
    mast.setMatrixAt(k, at.matrix);
    at.position.y = y + 12.6;
    at.lookAt(tx, y, tz);
    at.updateMatrix();
    head.setMatrixAt(k, at.matrix);
    halo.set([x, y + 12.6, z], k * 3);
  });
  const points = new THREE.BufferGeometry();
  points.setAttribute("position", new THREE.BufferAttribute(halo, 3));
  const flare = new THREE.Points(points, new THREE.PointsMaterial({ map: glow, size: detail < 1 ? 7 : 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  flare.renderOrder = 12;
  group.add(mast, head, flare);
  return group;
}

/** The pit box, far below the track so the two never meet. */
export function buildGarage() {
  const group = new THREE.Group();
  const flat = (w: number, h: number, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const floor = new THREE.MeshPhysicalMaterial({ color: "#9aa3ab", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const wall = new THREE.MeshStandardMaterial({ color: "#d5dbe0", roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: "#39434d", roughness: 0.5 });
  const lamp = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
  flat(40, 40, floor, 0, 0, 0, -Math.PI / 2);
  for (const [x, z, ry, w] of [[0, -6.5, 0, 26], [0, 6.5, Math.PI, 26], [-9, 0, Math.PI / 2, 13], [9, 0, -Math.PI / 2, 13]]) {
    flat(w, 5, wall, x, 2.5, z, 0, ry);
    flat(w, 1.1, dark, x + Math.sin(ry) * 0.02, 0.55, z + Math.cos(ry) * 0.02, 0, ry);
  }
  flat(40, 40, wall, 0, 4.6, 0, Math.PI / 2);
  for (const z of [-3.2, 0, 3.2]) flat(11, 0.35, lamp, 0, 4.55, z, Math.PI / 2);
  const paint = new THREE.MeshStandardMaterial({ color: "#f4f6f7", roughness: 0.6 });
  for (const z of [-1.6, 1.6]) flat(7.5, 0.08, paint, 0, 0.005, z, -Math.PI / 2);
  for (const x of [-3.75, 3.75]) flat(0.08, 3.28, paint, x, 0.005, 0, -Math.PI / 2);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.11, 14, 32), new THREE.MeshStandardMaterial({ color: "#191a1c", roughness: 0.9 }));
    tyre.rotation.x = Math.PI / 2;
    tyre.position.set(-6 + i * 0.85, 0.12 + k * 0.23, -5.8);
    tyre.castShadow = true;
    group.add(tyre);
  }
  return group;
}
