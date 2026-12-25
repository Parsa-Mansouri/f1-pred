/** Everything around the car: road, kerbs, gravel, walls, stands, trees, land and sky, built from the track data. */
import * as THREE from "three";
import { asphalt, blades, dice, grain, leaves, painted, translucent } from "./surfaces";
import type { Place } from "./places";
import { buildLand, dip, edges, layTown, Plots, ramp, type Block } from "./land";
import type { Track } from "./track";

interface Strip { from: number; to: number; yFrom?: number; yTo?: number; tile?: number; where?: (i: number) => boolean;
  /** Measured from the racing line instead of the middle. */
  onLine?: boolean }

/** A strip that follows the track, from one offset to another (left is negative). */
function strip(track: Track, { from, to, yFrom = 0, yTo = 0, tile = 16, where, onLine }: Strip) {
  const { n, road: ROAD } = track, v: number[] = [], uv: number[] = [], ix: number[] = [];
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
  const city = place.ground === "city", wooded = place.trees === "fir" || ["monza", "montreal"].includes(place.track), e = edges(track, place), { road: ROAD, wall: WALL } = e, look = GROUND[place.ground];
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

  const land = buildLand(track, place, detail), plots = new Plots(), { wet, floor: ground, lowest, sea, box: [minX, maxX, minZ, maxZ] } = land;
  // After dark the floodlights only reach so far.
  const lit = (d: number) => (light.high === LIGHTS.night.high ? 1 - 0.9 * ramp(24, 150, d) : 1);
  const spots = land.geometry.attributes.position, shade = new Float32Array(spots.count * 3), tone = new THREE.Color(), forest = new THREE.Color("#2c4527");
  const [green, dry, scrub] = look.land.map((x) => new THREE.Color(x));
  for (let i = 0; i < spots.count; i++) {
    const patch = Math.sin(spots.getX(i) * 0.021 + Math.sin(spots.getZ(i) * 0.017) * 2) * 0.5 + 0.5;
    tone.copy(green).lerp(dry, patch * 0.75).lerp(scrub, roll() * 0.35);
    // Hills under trees look dark from afar.
    if (wooded) tone.lerp(forest, ramp(70, 260, land.away[i]) * ramp(-0.35, 0.25, Math.sin(spots.getX(i) * 0.013) + Math.cos(spots.getZ(i) * 0.011 + 1)) * 0.85);
    tone.multiplyScalar(lit(land.away[i])).toArray(shade, i * 3);
  }
  land.geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const size = detail < 1 ? 256 : 512, turf = grain(size, 24, 150, 2.4, 5), stones = grain(size, 48, 210, 4, 9);
  const tiled = (g: { map: THREE.Texture; normalMap: THREE.Texture }, u: number, v: number) => {
    const [map, normalMap] = [g.map.clone(), g.normalMap.clone()];
    map.repeat.set(u, v);
    normalMap.repeat.set(u, v);
    return { map, normalMap };
  };
  const field = turf.map.clone();
  field.repeat.set((maxX - minX + 2200) / 11, (maxZ - minZ + 2200) / 11);
  // Drawn after the things in front of it, so hidden parts cost nothing.
  put(land.geometry, new THREE.MeshLambertMaterial({ map: field, vertexColors: true })).renderOrder = 5;

  let sway: THREE.Texture | null = null;
  if (sea) {
    const ripple = tiled(turf, 260, 260).normalMap;
    sway = ripple;
    const water = put(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: light.dark ? "#0a1a2c" : "#1d6a8c", roughness: 0.12, metalness: 0.35, normalMap: ripple, normalScale: new THREE.Vector2(0.32, 0.32) }));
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
  const stone = new THREE.MeshStandardMaterial({ map: stones.map, color: "#c4b8a4", roughness: 0.95, side: THREE.DoubleSide }), earth = verge.clone();
  earth.side = THREE.DoubleSide;
  for (const side of [-1, 1]) {
    const order = (a: number, b: number) => (side < 0 ? { from: -b, to: -a } : { from: a, to: b });
    const lift = (a: number, b: number) => (side < 0 ? { yFrom: b, yTo: a } : { yFrom: a, yTo: b });
    const isKerb = (i: number) => corner(i, 5, 0.0052) !== 0;
    const isSand = (i: number) => corner(i, 12, 0.0052) === -side;
    put(strip(track, { ...order(ROAD, ROAD + Math.min(1.5, place.runoff * 0.75)), ...lift(0.015, 0.1), tile: 4, where: isKerb }), kerbs);
    const [lip, foul] = [-dip(e, e.flat), -e.drop], at = -dip(e, WALL);
    put(strip(track, { ...order(ROAD, e.flat), ...lift(-0.02, lip), tile: 9 }), verge);
    put(strip(track, { ...order(e.flat, e.bank), ...lift(lip, foul), tile: 9, where: (i) => city || !isSand(i) }), verge);
    if (!city) put(strip(track, { ...order(e.flat, e.bank), ...lift(lip, foul), tile: 9, where: isSand }), sand);
    // Where the land falls away, or a lower road runs beside this one, the edge stands on a wall instead of hanging in the air.
    const level = (i: number) => data.bridge === undefined || Math.abs(((i - data.bridge + n * 1.5) % n) - n / 2) > 10;
    put(strip(track, { from: side * e.bank, to: side * e.bank, yFrom: foul, yTo: foul - 14, tile: 12, where: level }), city ? stone : earth);
    // The wall stops where another part of the track runs close by.
    const clear = (i: number) => track.free(i, side) > WALL;
    const barrier = strip(track, { from: side * WALL, to: side * WALL, yFrom: at - 0.15, yTo: at + (city ? 1 : 1.2), tile: 8, where: clear });
    put(barrier, armco).castShadow = true;
    // A dark line where the wall meets the ground.
    if (city) put(strip(track, { from: side * (WALL + 0.1), to: side * (WALL + 0.1), yFrom: at + 1, yTo: at + 3.6, tile: 4, where: clear }), fence, false).renderOrder = 8;
    put(strip(track, { from: side * (WALL - 0.8), to: side * WALL, yFrom: 0.02 - dip(e, WALL - 0.8), yTo: at + 0.02, tile: 8, where: clear }), foot, false).renderOrder = 6;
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
  const span = Math.min(17, WALL + 0.8);
  gantry.add(box(0.5, 9, 0.5, steel, 0, 2.5, -span), box(0.5, 9, 0.5, steel, 0, 2.5, span), box(1, 1.3, span * 2, steel, 0, 7, 0));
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
  const roomy = (i: number, side: number, far: number) => [-6, 0, 6].every((d) => track.free(i + d, side) > Math.min(far, 59));
  const claim = (i: number, offset: number, back: number) => { const [x, , z] = track.beside(i, offset + Math.sign(offset) * back); if (wet(x, z) > -14 || !plots.free(x, z, 12)) return false; plots.take(x, z, 19); return true; };
  const pits = roomy(start, 1, WALL + 24) ? 1 : -1, face = (g: THREE.Object3D, turned: boolean) => { if (turned) g.rotation.y = Math.PI; const holder = new THREE.Group(); holder.add(g); return holder; };
  for (let k = -3; k <= 3; k++) if (roomy(start + k * 10, -pits, WALL + 19) && claim(start + k * 10, -pits * (WALL + 6), 6)) putAt(face(stand(), pits < 0), start + k * 10, -pits * (WALL + 6));
  for (let i = 0; i < n; i += 4) {
    const turn = corner(i, 2, 0.011);
    if (turn && corner(i - 4, 2, 0.011) !== turn && i % 8 === 0) {
      if (roomy(i, -turn, WALL + 24) && (!place.streets || i % 24 === 0) && claim(i, -turn * (WALL + 10), 6)) putAt(face(stand(), turn < 0), i, -turn * (WALL + 10));
    }
  }
  for (let k = -5; k <= 5; k++) if (roomy(start + (k * 6.6 | 0), pits, WALL + 21) && claim(start + (k * 6.6 | 0), pits * (WALL + 8), 6)) {
    const g = new THREE.Group();
    g.add(box(26, 5, 12, white, 0, 2.5, 6), box(26.4, 3.6, 10, glass, 0, 7, 6.5), box(27, 0.5, 14, white, 0, 9.1, 5.5));
    for (const x of [-9.5, -3.2, 3.2, 9.5]) g.add(box(5.2, 3.6, 0.3, glass, x, 1.8, -0.05));
    putAt(face(g, pits < 0), start + (k * 6.6 | 0), pits * (WALL + 8));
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
      putAt(holder, i, side * (WALL - 0.15), 0.62 - dip(e, WALL));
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
  if (place.skyline) {
    const town = layTown(track, place, land, plots, detail, roll);
    group.add(buildCity(town, place, light, roll));
    if (!light.dark && place.streets) {
      const shade = new THREE.MeshBasicMaterial({ color: "#0b1220", vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      put(shadeRoad(track, town, WALL, light.sun), shade, false).renderOrder = 7;
    }
  }
  if (light.dark) group.add(buildLamps(track, WALL, detail));

  await breathe();
  // Trees and low scrub, in clumps.
  const count = Math.round(({ pine: 1500, round: 2100, fir: 4200, palm: 420, none: 0 })[place.trees] * detail * (city ? 0.9 : THREE.MathUtils.clamp(((maxX - minX) * (maxZ - minZ)) / 900_000, 0.9, 1.7))), at = new THREE.Object3D();
  // A crown is a cluster of leafy cards, lit as if it were one round shape.
  const cards = detail < 1 ? 9 : 17, cv: number[] = [], cn: number[] = [], cu: number[] = [], ci: number[] = [];
  const cone = place.trees === "fir";
  for (let k = 0; k < cards; k++) {
    // Firs narrow to a point; the others are round.
    const share = k / (cards - 1), big = cone ? 1.12 - share * 0.92 : 1;
    const a = k * 2.4, h = share * 1.5 - 0.62, r = cone ? big * 0.42 : Math.sqrt(Math.max(0, 1 - h * h)) * 0.55;
    const middle = new THREE.Vector3(Math.cos(a) * r, h * 0.62, Math.sin(a) * r);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(roll() * 1.6 - 0.8, roll() * 6.28, roll() * 0.8 - 0.4));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => {
      const p = new THREE.Vector3(x * 0.72 * big, y * (cone ? 0.3 : 0.62), 0).applyQuaternion(turn).add(middle), out = p.clone().add(new THREE.Vector3(0, 0.35, 0)).multiply(new THREE.Vector3(1, cone ? 0.5 : 1, 1)).normalize();
      cv.push(p.x, p.y, p.z);
      cn.push(out.x, out.y, out.z);
      cu.push((x + 1) / 2, (y + 1) / 2);
    });
    ci.push(...[0, 1, 2, 0, 2, 3].map((q) => q + k * 4));
  }
  const crownShape = new THREE.BufferGeometry(), farShape = new THREE.BufferGeometry();
  crownShape.setAttribute("position", new THREE.Float32BufferAttribute(cv, 3));
  crownShape.setAttribute("normal", new THREE.Float32BufferAttribute(cn, 3));
  crownShape.setAttribute("uv", new THREE.Float32BufferAttribute(cu, 2));
  crownShape.setIndex(ci);
  // Far away a third of the leaves will do.
  for (const key of ["position", "normal", "uv"]) farShape.setAttribute(key, crownShape.attributes[key]);
  farShape.setIndex(ci.filter((_, k) => Math.floor(k / 6) % 3 === 0));
  const crowns = new THREE.InstancedMesh(crownShape, translucent(new THREE.MeshLambertMaterial({ map: leaves(4), color: new THREE.Color(1.15, 1.15, 1.05), alphaTest: 0.45, side: THREE.DoubleSide }), light.sun, 0.9), count);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 6), new THREE.MeshLambertMaterial({ color: "#6d5744" }), count);
  const leaf = (place.trees === "fir" ? ["#24402a", "#42603a"] : ["#4a6b2f", "#7d9a45"]).map((x) => new THREE.Color(x));
  let made = 0;
  for (let tries = 0; made < count && tries < count * 14; tries++) {
    let x = minX - 420 + roll() * (maxX - minX + 840), z = minZ - 420 + roll() * (maxZ - minZ + 840);
    // Half of them stand along the track, where the cameras are.
    const lined = tries % 2 === 1;
    if (lined) [x, , z] = track.beside(Math.floor(roll() * n), (roll() < 0.5 ? -1 : 1) * (WALL + (city ? 2.6 + roll() ** 2 * 60 : 8 + roll() ** (wooded ? 3 : 2) * 170)));
    if (!((city || wooded) && lined) && Math.sin(x * 0.019 + 2) + Math.cos(z * 0.023 - x * 0.007) + roll() * 1.1 < 0.75) continue;
    const { d } = track.nearest(x, z);
    if (d < WALL + (city ? 2.4 : 7) || wet(x, z) > -8 || !plots.free(x, z, 1.5)) continue;
    const tall = roll() > (place.trees === "pine" ? 0.45 : place.trees === "palm" ? 0 : 0.2), y = ground(x, z);
    // Trunk height, crown width, crown height as a share of its width.
    const [h, w, squash] = !tall ? [0.4, 1.2 + roll() * 1.3, 0.7] : ({
      pine: () => [5 + roll() * 4, 2.6 + roll() * 1.8, 0.5], round: () => [2.6 + roll() * 1.6, 3 + roll() * 2.2, 1],
      fir: () => [5 + roll() * 3, 2.6 + roll() * 1.3, 3.1], palm: () => [6 + roll() * 4, 2.1 + roll() * 0.7, 0.32], none: () => [0, 0, 0],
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
  const woods = areas(crowns, patch).map((part) => {
    const far = new THREE.InstancedMesh(farShape, part.material, part.count);
    far.instanceMatrix = part.instanceMatrix;
    far.instanceColor = part.instanceColor;
    far.boundingSphere = part.boundingSphere;
    far.visible = false;
    part.castShadow = true;
    group.add(far);
    return { part, far };
  });
  areas(trunks, patch);

  await breathe();
  // Real tufts beside the road, where the cameras stand.
  const tufts = Math.round(34_000 * detail * look.grown), quad = new THREE.PlaneGeometry(0.62, 0.27).translate(0, 0.11, 0), cross = quad.clone().rotateY(Math.PI / 2);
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
    const i = Math.floor(roll() * n), side = roll() > 0.5 ? 1 : -1, far = ROAD + 1.9 + roll() ** 1.3 * (WALL - ROAD - 2.2), h = corner(i, 12, 0.0052) === -side && far > e.flat - 0.4 ? 0 : 0.55 + roll() * 0.9;
    if (track.free(i, side) < far + 1) { tuftGrass.setMatrixAt(k, at.matrix.makeScale(0, 0, 0)); continue; }
    const [x, y, z] = track.beside(i, side * far), [x2, y2, z2] = track.beside(i + 1, side * far), t = roll();
    at.position.set(x + (x2 - x) * t, y + (y2 - y) * t - 0.04 - dip(e, far), z + (z2 - z) * t);
    at.rotation.set(0, roll() * 6.28, 0);
    at.scale.setScalar(h);
    at.updateMatrix();
    tuftGrass.setMatrixAt(k, at.matrix);
    tuftGrass.setColorAt(k, tone.copy(short).lerp(straw, roll() ** 2));
  }
  const lawns = areas(tuftGrass, patchGrass);

  await breathe();
  return { group, ground, startAt: start * track.step, near(x, z) {
    const now = performance.now() / 1000;
    sway?.offset.set((now * 0.021) % 1, (now * 0.034) % 1);
    for (const { part, far } of woods) { const s = part.boundingSphere!; part.visible = Math.hypot(s.center.x - x, s.center.z - z) - s.radius < 140; far.visible = !part.visible; }
    for (const lawn of lawns) { const s = lawn.boundingSphere!; lawn.visible = Math.hypot(s.center.x - x, s.center.z - z) < 150; }
  } };
}

/** Where the buildings keep the sun off the road, as soft dark patches worked out once. */
function shadeRoad(track: Track, blocks: Block[], wall: number, sun: THREE.Vector3) {
  const across = 8, flat = Math.hypot(sun.x, sun.z), [dx, dz, rise] = [sun.x / flat, sun.z / flat, sun.y / flat], size = 40, cells = new Map<string, Block[]>();
  for (const b of blocks) for (let a = -1; a <= 1; a++) for (let k = -1; k <= 1; k++) {
    const key = `${Math.floor(b.x / size) + a} ${Math.floor(b.z / size) + k}`;
    cells.set(key, [...(cells.get(key) ?? []), b]);
  }
  const shaded = (x: number, y: number, z: number) => {
    for (let t = 2; t < 70; t += 3) {
      const [px, pz, py] = [x + dx * t, z + dz * t, y + rise * t];
      for (const b of cells.get(`${Math.floor(px / size)} ${Math.floor(pz / size)}`) ?? []) {
        if (py > b.y + b.high) continue;
        const [cos, sin, ox, oz] = [Math.cos(b.turn), Math.sin(b.turn), px - b.x, pz - b.z];
        if (Math.abs(ox * cos - oz * sin) < b.wide / 2 && Math.abs(ox * sin + oz * cos) < b.deep / 2) return true;
      }
    }
    return false;
  };
  const v: number[] = [], colour: number[] = [], ix: number[] = [], w = across + 1;
  for (let i = 0; i <= track.n; i++) for (let k = 0; k <= across; k++) {
    const [x, y, z] = track.beside(i, track.clear(i, (k / across) * 2 * wall - wall));
    v.push(x, y + 0.03, z);
    colour.push(1, 1, 1, shaded(x, y, z) ? 0.5 : 0);
    if (i < track.n && k < across) { const q = i * w + k; ix.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 4));
  geometry.setIndex(ix);
  return geometry;
}

/** Four by four windows of one kind of front, drawn with the light from above: ledges, deep frames, balconies. */
function front(kind: number, wall: string, roll: () => number) {
  const lamps = Array.from({ length: 16 }, () => (roll() < 0.4 ? ["#ffd9a0", "#ffe9c4", "#c4d8ff"][Math.floor(roll() * 3)] : "")), glassy = kind === 1;
  const draw = (lit: boolean) => painted(256, 256, (pen) => {
    pen.fillStyle = lit ? "#000" : wall;
    pen.fillRect(0, 0, 256, 256);
    if (!lit) for (let k = 0; k < 900; k++) { pen.fillStyle = roll() > 0.5 ? "rgb(255 255 255 / 0.05)" : "rgb(0 0 0 / 0.05)"; pen.fillRect(roll() * 256, roll() * 256, 3 + roll() * 9, 2 + roll() * 5); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const [w, h] = glassy ? [58, 46] : kind === 2 ? [40, 30] : [24, 40], left = x * 64 + (64 - w) / 2, top = y * 64 + (glassy ? 6 : 10), lamp = lamps[y * 4 + x];
      if (lit) {
        if (!lamp) continue;
        const g = pen.createLinearGradient(0, top, 0, top + h);
        g.addColorStop(0, lamp); g.addColorStop(1, "#3a2c1a");
        pen.fillStyle = g; pen.fillRect(left, top, w, h * (0.6 + roll() * 0.4));
        continue;
      }
      const g = pen.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, "#232c36"); g.addColorStop(1, glassy ? "#7e98ad" : "#53626f");
      pen.fillStyle = g; pen.fillRect(left, top, w, h);
      // The frame throws a shadow on the glass, and the sill catches the light.
      pen.fillStyle = "rgb(0 0 0 / 0.45)"; pen.fillRect(left, top, w, 4); pen.fillRect(left, top, 3, h);
      pen.fillStyle = "rgb(255 255 255 / 0.5)"; pen.fillRect(left - 2, top + h, w + 4, 3);
      pen.fillStyle = "rgb(0 0 0 / 0.22)"; pen.fillRect(left - 2, top + h + 3, w + 4, 3);
      if (kind === 0) {
        pen.fillStyle = "#6f8a80"; pen.fillRect(left - 11, top, 10, h); pen.fillRect(left + w + 1, top, 10, h);
        if (y % 2) { pen.fillStyle = "rgb(20 24 30 / 0.7)"; for (let k = -10; k <= w + 8; k += 5) pen.fillRect(left + k, top + h - 13, 1.5, 13); pen.fillRect(left - 11, top + h - 14, w + 22, 2); }
      } else if (kind === 2) { pen.fillStyle = "rgb(255 255 255 / 0.3)"; pen.fillRect(x * 64, y * 64 + 54, 64, 4); pen.fillStyle = "rgb(0 0 0 / 0.25)"; pen.fillRect(x * 64, y * 64 + 58, 64, 5); }
      else if (glassy) { pen.fillStyle = "rgb(0 0 0 / 0.35)"; pen.fillRect(left + w / 2 - 1, top, 2, h); }
    }
  });
  return { map: draw(false), lights: draw(true) };
}

/** Blocks around a street circuit, or a skyline behind a park. Windows are lit after dark. */
function buildCity(blocks: Block[], place: Place, light: Light, roll: () => number) {
  const group = new THREE.Group(), [low, high] = place.skyline!, old = place.track === "monte-carlo" || place.track === "baku", tone = new THREE.Color();
  const kinds = (old ? [0, 2, 0] : [2, 1, 0]).map((kind) => {
    const { map, lights } = front(kind, kind === 1 ? "#8c98a3" : "#f1ede6", roll);
    return new THREE.MeshStandardMaterial({ map, roughness: kind === 1 ? 0.3 : 0.88, metalness: kind === 1 ? 0.25 : 0, ...(light.dark && { emissive: "#ffffff", emissiveMap: lights, emissiveIntensity: 1.1 }) });
  });
  const walls = (old ? ["#f0cf9c", "#e9b48a", "#f6e6c8", "#efc7b0", "#fff3dd"] : ["#ffffff", "#d3dbe2", "#eadfce", "#c2ccd6", "#d9c9b6"]).map((x) => new THREE.Color(x));
  const signs = ["#ff3d7f", "#35c8ff", "#ffb52e", "#8a5bff", "#ffffff"].map((x) => new THREE.Color(x).multiplyScalar(2.2)), neon = light.dark && Boolean(place.streets);
  // A ledge around every roof and a plant room on top, so nothing ends as a plain box. In the night cities some are lit.
  const slab = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), glowing = blocks.map(() => neon && roll() < 0.3);
  const roofs = new THREE.InstancedMesh(slab, new THREE.MeshLambertMaterial({ color: "#ffffff" }), blocks.length * 2), signsOn = new THREE.InstancedMesh(slab, new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false }), Math.max(1, glowing.filter(Boolean).length));
  signsOn.count = 0;
  const at = new THREE.Object3D();
  blocks.forEach((b, k) => {
    const set = (mesh: THREE.InstancedMesh, i: number, y: number, w: number, h: number, d: number, colour: THREE.Color) => {
      at.position.set(b.x, y, b.z);
      at.rotation.y = b.turn;
      at.scale.set(w, h, d);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
      mesh.setColorAt(i, colour);
    };
    const top = b.y + b.high, grey = tone.set("#b9bdbf").multiplyScalar(light.dark ? 0.5 : 0.8 + roll() * 0.3);
    set(roofs, k * 2, top - 0.5, b.wide + 0.9, 1.1, b.deep + 0.9, grey);
    set(roofs, k * 2 + 1, top, b.wide * (0.25 + roll() * 0.3), 2.4 + roll() * 2, b.deep * (0.3 + roll() * 0.3), grey);
    if (glowing[k]) set(signsOn, signsOn.count++, top + 0.65, b.wide + 1.1, 0.35, b.deep + 1.1, signs[Math.floor(roll() * signs.length)]);
  });
  group.add(roofs, signsOn);
  // A few block shapes, each with its own window spacing, so nothing stretches much.
  const shares = [0, 0.25, 0.6, 1], sorted = new Map<number, Block[]>();
  for (const block of blocks) {
    const share = (block.high - low) / (high - low), size = shares.reduce((best, s, k) => (Math.abs(s - share) < Math.abs(shares[best] - share) ? k : best), 0), key = Math.floor(roll() * kinds.length) * shares.length + size;
    sorted.set(key, [...(sorted.get(key) ?? []), block]);
  }
  for (const [key, list] of sorted) {
    const h = low + (high - low) * shares[key % shares.length], shape = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), uv = shape.attributes.uv;
    // Windows about 3.3 m apart, four to a picture. The roof is plain.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, i >= 8 && i < 16 ? 0.01 : uv.getX(i) * (i < 8 ? 1 : 2), i >= 8 && i < 16 ? 0.01 : uv.getY(i) * Math.max(1, Math.round(h / 13)));
    const mesh = new THREE.InstancedMesh(shape, kinds[Math.floor(key / shares.length)], list.length);
    list.forEach((block, k) => {
      at.position.set(block.x, block.y, block.z);
      at.rotation.y = block.turn;
      at.scale.set(block.wide, block.high, block.deep);
      at.updateMatrix();
      mesh.setMatrixAt(k, at.matrix);
      mesh.setColorAt(k, walls[Math.floor(roll() * walls.length)]);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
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
