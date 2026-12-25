/** Runs the 3D scene on one canvas: the car laps the track while the menu picks the camera. */
import * as THREE from "three";
import { buildCar, WHEEL, type Paint } from "./car";
import { AFTERNOON, buildGarage, buildScenery, buildSky } from "./scenery";
import { thickAir } from "./surfaces";
import { Track, type TrackData } from "./track";

export type View = "picks" | "garage" | "season" | "last";

export interface World {
  setView(view: View): void;
  setPaint(paint: Paint): void;
  setInset(inset: Inset): void;
  /** Stops the clock but keeps the picture. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

interface Options {
  canvas: HTMLCanvasElement;
  data: TrackData;
  paint: Paint;
  view: View;
  paused: boolean;
  /** 0 to 1 around the lap, and metres per second, every frame. */
  onMove(lap: number, speed: number): void;
  /** The picture jumps: hide the join. */
  onCut(): void;
  onReady(): void;
}

/** Pixels covered by the menu, so the car can sit in the part that isn't. */
export interface Inset { left: number; bottom: number }

const GARAGE_Y = -300;

export async function createWorld({ canvas, data, paint, view, paused, onMove, onCut, onReady }: Options): Promise<World> {
  const small = matchMedia("(pointer: coarse)").matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // How many pixels to draw. Lowered when the device can't keep up, so motion stays smooth and only sharpness gives.
  let budget = small ? 900_000 : 1_900_000;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 9000), light = AFTERNOON;
  thickAir(light.sun, "#fff1d8");
  const haze = new THREE.Fog(light.haze, 500, 4200);
  const track = new Track(data), scenery = await buildScenery(track, small ? 0.4 : 1, light), garage = buildGarage(), sky = buildSky(light);
  garage.position.y = GARAGE_Y;
  scene.add(scenery.group, garage, sky);

  const prefilter = new THREE.PMREMGenerator(renderer), outside = new THREE.Scene();
  outside.add(buildSky(light));
  const skyLight = prefilter.fromScene(outside, 0, 0.1, 5000).texture;
  const studio = new THREE.Scene();
  studio.background = new THREE.Color("#6f777e");
  for (const [x, y, z, w, h, d, p] of [[0, 6, 0, 10, 0.2, 1.2, 9], [0, 6, 3.4, 10, 0.2, 0.7, 7], [0, 6, -3.4, 10, 0.2, 0.7, 7], [8, 2, 0, 0.2, 3, 9, 1.4]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p) }));
    panel.position.set(x, y, z);
    studio.add(panel);
  }
  const studioLight = prefilter.fromScene(studio, 0.02).texture;
  prefilter.dispose();

  const sun = new THREE.DirectionalLight(light.sunColour, light.sunPower);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 240 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const car = buildCar(paint);
  scene.add(car.group);

  // Driving
  let s = scenery.startAt - 60, lean = 0, dive = 0, still = paused, now: View = view;
  const basis = new THREE.Matrix4(), forward = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), here = new THREE.Vector3();
  let bend = 0, speed = 0;
  function drive(dt: number) {
    const spot = track.at(s);
    const change = (track.at(s + 4).speed - spot.speed) * spot.speed / 4;
    speed = spot.speed;
    s = (s + speed * dt) % data.length;
    const at = track.at(s);
    bend = at.bend;
    here.set(at.x, at.y + 0.02, at.z);
    forward.set(at.tx, at.ty, at.tz);
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    up.crossVectors(right, forward);
    car.setBrake(change < -8 && now !== "garage");
    const ease = 1 - Math.exp(-dt * 6);
    lean += (THREE.MathUtils.clamp(speed * speed * bend * 0.0006, -0.02, 0.02) - lean) * ease;
    dive += (THREE.MathUtils.clamp(change * 0.0005, -0.014, 0.01) - dive) * ease;
    if (now === "garage") {
      car.group.position.set(0, GARAGE_Y, 0);
      car.group.quaternion.identity();
      car.steer.forEach((w) => (w.rotation.y = 0.22));
    } else {
      car.group.position.copy(here);
      car.group.quaternion.setFromRotationMatrix(basis.makeBasis(forward, up, right));
      car.group.rotateZ(dive);
      car.group.rotateX(-lean);
      car.steer.forEach((w) => (w.rotation.y = -Math.atan(3.5 * bend) * 1.3));
      car.spin.forEach((w) => (w.rotation.y -= (speed * dt) / WHEEL));
    }
    onMove(s / data.length, speed);
  }

  // Cameras
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), aim = new THREE.Vector3(), spotAt = new THREE.Vector3(), p = new THREE.Vector3();
  let shot = 0, shotTime = 0, fresh = true, inset: Inset = { left: 0, bottom: 0 }, open = 1, spotS = 0, fov = 35, orbit = 0, rise = 1;
  const fromEye = new THREE.Vector3(), fromLook = new THREE.Vector3();
  const shots = ["trackside", "chase", "trackside", "side", "trackside", "nose"] as const;
  const ahead = (d: number) => ((d % data.length) + data.length * 1.5) % data.length - data.length / 2;

  function nextShot(first = false) {
    shot = first ? 0 : (shot + 1) % shots.length;
    shotTime = 0;
    fresh = true;
    if (shots[shot] === "trackside") {
      // Beside the next corner if one is near, on its outside, where the car comes towards the lens.
      let best = 170, most = 0;
      for (let d = 110; d < 260; d += 8) { const b = Math.abs(track.at(s + d).bend); if (b > most) { most = b; best = d; } }
      if (first) best = 80;
      spotS = s + best;
      const at = track.at(spotS), side = at.bend > 0 ? -1 : 1, q = track.at(spotS, side * 11.5);
      spotAt.set(q.x, q.y + (shot === 2 ? 4.2 : 1.35), q.z);
    }
    if (!first) onCut();
  }

  const wide = () => Math.max(1, 1.25 / open); // a tall phone picture stands further back
  const whole = () => Math.min(2.5, Math.max(1, 1.25 / camera.aspect)); // far enough to fit the car from end to end
  function film(dt: number) {
    shotTime += dt;
    const k = 1 - Math.exp(-dt * 7);
    if (now === "garage") {
      orbit += dt * 0.12;
      const a = 0.75 + Math.sin(orbit) * 0.55, d = 7.6;
      eye.set(Math.cos(a) * d, GARAGE_Y + 1.35, Math.sin(a) * Math.min(d, 6.2));
      look.set(0, GARAGE_Y + 0.5, 0);
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * Math.min(1.9, whole())));
    } else if (now === "season") {
      orbit += dt * 0.05;
      const d = 1850 * wide();
      eye.set(Math.sin(orbit) * d * 0.55, 1120 * wide(), Math.cos(orbit) * d * 0.62);
      look.set(0, 0, 0);
      fov = 36;
    } else if (now === "last") {
      p.copy(here).addScaledVector(forward, -7.4 * wide()).addScaledVector(up, 1.75);
      eye.lerp(p, fresh ? 1 : 1 - Math.exp(-dt * 14));
      aim.copy(here).addScaledVector(forward, 9).addScaledVector(up, 0.7);
      look.lerp(aim, fresh ? 1 : k);
      fov = 46 + speed * 0.14;
    } else {
      const kind = shots[shot];
      if (kind === "trackside") {
        const gone = ahead(s - spotS);
        eye.copy(spotAt);
        aim.copy(here).addScaledVector(up, 0.5).addScaledVector(forward, 0.6);
        look.lerp(aim, fresh ? 1 : 1 - Math.exp(-dt * 18));
        const target = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((3.3 * whole()) / eye.distanceTo(here))), 5, 52);
        fov = fresh ? target : fov + (target - fov) * (1 - Math.exp(-dt * 5));
        if (gone > 55 || shotTime > 11) nextShot();
      } else {
        const [back, high, across, ahd, to] = { chase: [-9.5, 3, 1.4, 12, 7], side: [1.2, 0.95, 5.4, 0.1, 5], nose: [7.4, 0.95, -1.9, -0.6, 5] }[kind];
        const w = kind === "chase" ? wide() : whole();
        p.copy(here).addScaledVector(forward, back * w).addScaledVector(up, high).addScaledVector(right, across * w);
        eye.lerp(p, fresh ? 1 : 1 - Math.exp(-dt * 26));
        look.copy(here).addScaledVector(forward, ahd).addScaledVector(up, 0.45);
        fov = kind === "chase" ? 42 : 44;
        if (shotTime > to) nextShot();
      }
    }
    fresh = false;
    if (rise < 1) {
      // The one long move: from the track up over the whole circuit.
      rise = Math.min(1, rise + dt / 2);
      const t = rise * rise * (3 - 2 * rise);
      eye.lerpVectors(fromEye, eye, t);
      look.lerpVectors(fromLook, look, t);
    }
    if (now !== "garage" && now !== "season") eye.y = Math.max(eye.y, scenery.ground(eye.x, eye.z) + 0.6);
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = fov;
    camera.near = now === "season" && rise === 1 ? 20 : 0.15;
    camera.updateProjectionMatrix();
    sky.position.copy(eye);
    const focus = now === "garage" ? car.group.position : here;
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(now === "garage" ? new THREE.Vector3(0.25, 0.95, 0.3) : light.sun, now === "garage" ? 4 : 110);
  }

  function dress() {
    const inside = now === "garage", high = now === "season";
    scenery.group.visible = sky.visible = !inside;
    garage.visible = inside;
    scenery.outline.visible = high;
    car.group.scale.setScalar(high ? 14 : 1);
    scene.environment = inside ? studioLight : skyLight;
    scene.environmentIntensity = inside ? 0.55 : 0.42;
    scene.fog = inside ? null : haze;
    haze.near = high ? 1400 : 500;
    haze.far = high ? 16_000 : 4200;
    sun.intensity = inside ? 1.1 : light.sunPower;
    sun.castShadow = !high;
  }

  // Sixty pictures a second at most, also on faster screens: steady beats fast, and it halves the work.
  let frame = 0, last = 0, slow = 0, counted = -60, before = 0, settled = false, ready = false;
  function draw(dt: number) {
    drive(dt);
    film(dt);
    scenery.near(eye.x, eye.z, now === "season");
    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady(); }
  }
  function tick(time: number) {
    frame = requestAnimationFrame(tick);
    if (time - last < 11) return;
    const gap = time - last, dt = Math.min(0.05, gap / 1000);
    if (last && gap < 200) {
      // The first frames are spent loading, so they say nothing about the machine.
      if (++counted > 0) slow += gap;
      if (counted === 40) {
        const average = slow / 40;
        // Fewer pixels only help when pixels are the problem. If the last cut changed nothing, undo it and stop.
        if (before && average > before * 0.93) { budget /= 0.72; settled = true; size(); }
        else if (!settled && average > 19 && budget > 420_000) { before = average; budget *= 0.72; size(); }
        else before = 0;
        slow = 0;
        counted = -5;
        canvas.dataset.quality = `${Math.round(budget / 1000)}k pixels, ${average.toFixed(1)}ms`;
      }
    }
    last = time;
    draw(dt);
  }
  function size() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(budget / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    open = (w - inset.left) / Math.max(1, h - inset.bottom);
    camera.setViewOffset(w, h, -inset.left / 2, inset.bottom / 2, w, h);
    if (still) draw(0);
  }
  const watch = new ResizeObserver(size);

  nextShot(true);
  dress();
  drive(0);
  watch.observe(canvas.parentElement!);
  if (!still) frame = requestAnimationFrame(tick);

  return {
    setView(next) {
      if (next === now) return;
      const cut = next === "garage" || now === "garage" || still;
      if (!cut && next === "season") { fromEye.copy(eye); fromLook.copy(look); rise = 0; } else { rise = 1; onCut(); }
      now = next;
      shotTime = 0;
      fresh = true;
      if (next === "picks") nextShot(true);
      dress();
      if (still) draw(0);
    },
    setPaint(next) { car.setPaint(next); if (still) draw(0); },
    setInset(next) { inset = next; size(); },
    setPaused(next) {
      if (next === still) return;
      still = next;
      last = 0;
      cancelAnimationFrame(frame);
      if (!still) frame = requestAnimationFrame(tick);
    },
    dispose() {
      cancelAnimationFrame(frame);
      watch.disconnect();
      const drop = (m: THREE.Material) => { const { map, normalMap, roughnessMap } = m as THREE.MeshStandardMaterial; [map, normalMap, roughnessMap].forEach((t) => t?.dispose()); m.dispose(); };
      for (const root of [scene, outside, studio]) root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(drop);
      });
      skyLight.dispose();
      studioLight.dispose();
      renderer.dispose();
    },
  };
}
