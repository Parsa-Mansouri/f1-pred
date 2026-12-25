/** Runs the 3D scene on one canvas: the car laps the track while the menu picks the camera. */
import * as THREE from "three";
import type { CarDesign, Face } from "@/lib/cars/design";
import { buildCar, loadCar, WHEEL } from "./car";
import { Duel, type Seat } from "./duel";
import { lookout } from "./lookout";
import { setOff, type Place } from "./places";
import { buildGarage, buildScenery, buildSky, LIGHTS } from "./scenery";
import { thickAir } from "./surfaces";
import { Track, type TrackData } from "./track";

export type View = "picks" | "garage" | "last";

export interface World {
  setView(view: View): void;
  setDesign(design: CarDesign, selected: number | null): void;
  /** The other player's car, racing yours. */
  setRival(design: CarDesign): void;
  /** Garage only: walk around the car by hand, in radians, and up towards the roof. */
  turn(around: number, up: number): void;
  /** Garage only: the helmet on its own, big, in place of the car. */
  setHelmet(alone: boolean): void;
  /** Garage only: go to where one face can be seen. */
  face(face: Face): void;
  /** Garage only: the bodywork under a point of the page, and the image on it. */
  touch(clientX: number, clientY: number): { face: Face; x: number; y: number; image: number | null } | null;
  setInset(inset: Inset): void;
  /** Stops the clock but keeps the picture. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

interface Options {
  canvas: HTMLCanvasElement;
  data: TrackData;
  place: Place;
  design: CarDesign;
  rival: CarDesign;
  view: View;
  paused: boolean;
  /** 0 to 1 around the lap, and metres per second, every frame. */
  onMove(lap: number, speed: number): void;
  /** The picture jumps: hide the join. */
  onCut(): void;
  onReady(): void;
}

/** Pixels covered by panels, so the car can sit in the part that isn't. A negative `left` means the right side. */
export interface Inset { left: number; bottom: number }

const GARAGE_Y = -300;

export async function createWorld({ canvas, data, place, design, rival, view, paused, onMove, onCut, onReady }: Options): Promise<World> {
  const small = matchMedia("(pointer: coarse)").matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // How many pixels to draw, for the light garage and the heavy track apart. Lowered when the device can't keep up, so
  // motion stays smooth and only sharpness gives, and raised when the graphics chip has time to spare.
  const quality = {
    garage: { pixels: small ? 1_500_000 : 5_000_000, before: 0, settled: false, capped: true },
    track: { pixels: small ? 900_000 : 1_900_000, before: 0, settled: false, capped: small },
  };
  const level = () => quality[now === "garage" ? "garage" : "track"];

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 9000), light = LIGHTS[place.light];
  thickAir(light.sun, light.glow);
  const haze = new THREE.Fog(light.haze, 500, 4200);
  const track = new Track(data), [parts, scenery] = await Promise.all([loadCar(), buildScenery(track, small ? 0.4 : 1, light, place)]), garage = buildGarage(), sky = buildSky(light);
  garage.position.y = GARAGE_Y;
  scene.add(scenery.group, garage, sky);

  const prefilter = new THREE.PMREMGenerator(renderer), outside = new THREE.Scene();
  // The sun lights the car by itself, so its reflection here is only a hint.
  const mirror = buildSky(light);
  (mirror.material as THREE.ShaderMaterial).uniforms.sunColour.value.multiplyScalar(0.15);
  outside.add(mirror);
  // Floodlights to reflect in the paint.
  if (light.dark) for (let k = 0; k < 10; k++) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(26, 27, 30), side: THREE.DoubleSide }));
    lamp.position.set((k - 4.5) * 5, 9, k % 2 ? 11 : -11);
    lamp.lookAt(0, 0, 0);
    outside.add(lamp);
  }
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

  // Wide enough for the trees and stands beside the road to throw shadows over it.
  const reach = small ? 26 : 38, sun = new THREE.DirectionalLight(light.sunColour, light.sunPower);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 240 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  let shown = design;
  const car = buildCar(parts, design, small ? 2048 : 3072, () => { if (still) draw(0); });
  const other = buildCar(parts, rival, small ? 512 : 1024, () => { if (still) draw(0); });
  scene.add(car.group, other.group);
  const bust = new THREE.Mesh(car.helmet.geometry, car.helmet.material), stand = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.26, 48), new THREE.MeshStandardMaterial({ color: "#14181d", roughness: 0.35, metalness: 0.4 }));
  bust.scale.setScalar(1.05);
  bust.position.set(0, GARAGE_Y + 1.08, 0);
  stand.position.set(-0.05, GARAGE_Y + 0.13, 0);
  bust.castShadow = stand.castShadow = stand.receiveShadow = true;
  bust.visible = stand.visible = false;
  scene.add(bust, stand);

  // Driving
  let s = setOff(scenery.startAt, data.length), still = paused, now: View = view;
  const basis = new THREE.Matrix4(), forward = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), here = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const mine = { car, lean: 0, dive: 0, lock: 0 }, theirs = { car: other, lean: 0, dive: 0, lock: 0 };
  let speed = 0;
  const duel = new Duel(track, s);

  /** Puts one car on the road and moves its body, wheels and lamp. Leaves its directions in forward, right and up. */
  function seat(who: typeof mine, seated: Seat, dt: number) {
    const spot = duel.place(seated);
    const change = (track.at(seated.at + 4).speed - spot.speed) * spot.speed / 4, ease = 1 - Math.exp(-dt * 6);
    here.set(spot.x, spot.y + 0.02, spot.z);
    forward.set(spot.tx, spot.ty, spot.tz);
    right.crossVectors(forward, UP).normalize();
    up.crossVectors(right, forward);
    who.lean += (THREE.MathUtils.clamp(spot.speed * spot.speed * spot.bend * 0.0006, -0.02, 0.02) - who.lean) * ease;
    who.dive += (THREE.MathUtils.clamp(change * 0.0005, -0.014, 0.01) - who.dive) * ease;
    who.lock += (-Math.atan(3.5 * spot.bend) * 1.3 - who.lock) * ease;
    who.car.setBrake(change < -8);
    who.car.group.position.copy(here);
    who.car.group.quaternion.setFromRotationMatrix(basis.makeBasis(forward, up, right));
    who.car.group.rotateZ(who.dive);
    who.car.group.rotateX(-who.lean);
    who.car.steer.forEach((w) => (w.rotation.y = who.lock));
    who.car.spin.forEach((w) => (w.rotation.y -= (spot.speed * dt) / WHEEL));
    return spot.speed;
  }

  function drive(dt: number) {
    duel.step(dt);
    s = duel.mine.at;
    other.group.visible = now !== "garage";
    if (other.group.visible) seat(theirs, duel.theirs, dt);
    speed = seat(mine, duel.mine, dt);
    if (now === "garage") {
      car.setBrake(false);
      car.group.position.set(0, GARAGE_Y, 0);
      car.group.quaternion.identity();
      car.steer.forEach((w) => (w.rotation.y = 0.22));
    }
    onMove(s / data.length, speed);
  }

  // Cameras
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), aim = new THREE.Vector3(), spotAt = new THREE.Vector3(), p = new THREE.Vector3();
  let shot = 0, shotTime = 0, fresh = true, inset: Inset = { left: 0, bottom: 0 }, open = 1, alone = false, spotS = 0, flank = 1, fov = 35, orbit = 0, angle = 0.75, wantAngle = 0.75, tilt = 0, wantTilt = 0, byHand = false;
  // Between close walls there is no room to film from the side.
  const shots = (["trackside", "chase", "trackside", place.runoff < 4 ? "nose" : "side", "trackside", place.runoff < 4 ? "chase" : "nose"] as const);
  const ahead = (d: number) => ((d % data.length) + data.length * 1.5) % data.length - data.length / 2;

  function nextShot(first = false) {
    shot = first ? 0 : (shot + 1) % shots.length;
    shotTime = 0;
    fresh = true;
    if (shots[shot] === "trackside") {
      const found = lookout(track, place, s, first ? 60 : 100, first ? 130 : 260, shot === 2 ? 4.2 : 1.35);
      // Nowhere sees the car all the way in: follow it instead.
      if (found) { spotS = found.s; spotAt.set(...found.eye); } else shot = shots.indexOf("chase");
    }
    if (!first) onCut();
  }

  const wide = () => Math.max(1, 1.25 / open); // a tall phone picture stands further back
  const whole = () => Math.min(2.5, Math.max(1, 1.25 / camera.aspect)); // far enough to fit the car from end to end
  function film(dt: number) {
    shotTime += dt;
    const k = 1 - Math.exp(-dt * 7);
    if (now === "garage") {
      if (!byHand) { orbit += dt * 0.12; wantAngle = 0.75 + Math.sin(orbit) * 0.55; }
      // How much wider the view must be for the whole car to fit beside or above the panel.
      const room = Math.max(1, (inset.left ? 1.6 : 1.3) / (camera.aspect * (1 - Math.abs(inset.left) / canvas.clientWidth)));
      const ease = still || fresh ? 1 : 1 - Math.exp(-dt * 9), far = (1 - tilt * 0.35) * Math.max(1, room / 1.8);
      angle += (wantAngle - angle) * ease;
      tilt += (wantTilt - tilt) * ease;
      eye.set(Math.cos(angle) * 7.6 * far, GARAGE_Y + 1.35 + tilt * 2.9, Math.sin(angle) * 6.2 * far);
      look.set(0, GARAGE_Y + 0.5, 0);
      if (alone) { eye.set(Math.cos(angle) * 5.6, GARAGE_Y + 1.5 + tilt * 3.4, Math.sin(angle) * 5.6); look.y = GARAGE_Y + 0.95; }
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * Math.min(1.8, room)));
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
        // Beside the car, but never through the wall: from the other side if that has more road.
        const reach = track.road + place.runoff - 0.7, x = duel.mine.x;
        if (fresh) flank = Math.sign(across) * x + Math.abs(across) * w > reach && Math.sign(across) * x > 0 ? -1 : 1;
        const aside = THREE.MathUtils.clamp(across * w * flank, -reach - x, reach - x);
        p.copy(here).addScaledVector(forward, back * w).addScaledVector(up, high).addScaledVector(right, aside);
        eye.lerp(p, fresh ? 1 : 1 - Math.exp(-dt * 26));
        look.copy(here).addScaledVector(forward, ahd).addScaledVector(up, 0.45);
        fov = kind === "chase" ? 42 : 44;
        if (shotTime > to) nextShot();
      }
    }
    fresh = false;
    if (now !== "garage") eye.y = Math.max(eye.y, scenery.ground(eye.x, eye.z) + 0.6);
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = fov;
    camera.near = 0.15;
    camera.updateProjectionMatrix();
    sky.position.copy(eye);
    const focus = now === "garage" ? car.group.position : here;
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(now === "garage" ? new THREE.Vector3(0.25, 0.95, 0.3) : light.sun, now === "garage" ? 4 : 110);
  }

  function dress() {
    const inside = now === "garage";
    scenery.group.visible = sky.visible = !inside;
    garage.visible = inside;
    bust.visible = stand.visible = inside && alone;
    car.group.visible = !bust.visible;
    scene.environment = inside ? studioLight : skyLight;
    scene.environmentIntensity = inside ? 1.05 : light.fill;
    scene.fog = inside ? null : haze;
    haze.near = 500;
    haze.far = 4200;
    sun.intensity = inside ? 1.7 : light.sunPower;
    // In the garage only the car throws a shadow, so all the detail goes there.
    const wide = inside ? 3.6 : reach;
    Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = inside ? 0.02 : 0.04;
  }

  // Sixty pictures a second at most, also on faster screens: steady beats fast, and it halves the work.
  let frame = 0, last = 0, slow = 0, work = 0, counted = -60, ready = false;
  const gl = renderer.getContext() as WebGL2RenderingContext, clock = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  let asked: WebGLQuery | null = null, chip: number[] = [];
  /** Draws, and now and then asks the graphics chip how long that took. The answer comes a few frames later. */
  function render() {
    const ask = clock && !asked && !still;
    if (ask) { asked = gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, asked!); }
    renderer.render(scene, camera);
    if (ask) return gl.endQuery(clock.TIME_ELAPSED_EXT);
    if (!clock || !asked || !gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) return;
    if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) chip.push(gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(asked);
    asked = null;
  }
  function draw(dt: number) {
    drive(dt);
    film(dt);
    const zoom = Math.min(1, fov / 35);
    car.setDistance(eye.distanceTo(car.group.position) * zoom);
    other.setDistance(small ? 99 : eye.distanceTo(other.group.position) * zoom * 1.4);
    scenery.near(eye.x, eye.z);
    render();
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
        const average = slow / 40, q = level(), busy = chip.sort((a, b) => a - b)[chip.length >> 1];
        // Fewer pixels only help when pixels are the problem, and not when the chip was waiting anyway. If the last cut changed nothing, undo it and stop.
        if (q.before && average > q.before * 0.93) { q.pixels /= 0.72; q.before = 0; q.settled = true; size(); }
        else if (!q.settled && average > 19 && !(busy < 9) && q.pixels > 420_000) { q.before = average; q.pixels *= 0.72; q.capped = true; size(); }
        else {
          q.before = 0;
          if (!q.capped && average < 16 && chip.length > 3 && busy < 7) { q.pixels = Math.min(5_000_000, q.pixels * Math.min(1.3, 8 / busy)); size(); }
        }
        canvas.dataset.quality = `${Math.round(q.pixels / 1000)}k pixels, ${average.toFixed(1)}ms, chip ${busy?.toFixed(1)}ms, page ${(work / 40).toFixed(1)}ms, ${renderer.info.render.calls} draws, ${Math.round(renderer.info.render.triangles / 1000)}k triangles`;
        work = 0;
        slow = 0;
        chip = [];
        counted = -5;
      }
    }
    last = time;
    const began = performance.now();
    draw(dt);
    work += performance.now() - began;
  }
  function size() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(level().pixels / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    open = (w - Math.abs(inset.left)) / Math.max(1, h - inset.bottom);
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
      onCut();
      now = next;
      slow = work = 0;
      chip = [];
      counted = -20;
      size();
      shotTime = 0;
      fresh = true;
      if (next === "picks") nextShot(true);
      dress();
      if (still) draw(0);
    },
    setDesign(next, selected) { shown = next; car.setDesign(next, selected); if (still) draw(0); },
    setRival(next) { other.setDesign(next, null); if (still) draw(0); },
    turn(around, up) {
      if (!byHand) { byHand = true; wantAngle = angle; }
      wantAngle += around;
      wantTilt = THREE.MathUtils.clamp(wantTilt + up, 0, 1);
      if (still) draw(0);
    },
    setHelmet(next) {
      if (next === alone) return;
      alone = next;
      onCut();
      fresh = true;
      dress();
    },
    face(face) {
      byHand = true;
      const aim = face === "left" ? -Math.PI / 2 : Math.PI / 2;
      // The short way round.
      if (face !== "top") wantAngle = angle + Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle));
      wantTilt = face === "top" ? 1 : 0;
      if (still) draw(0);
    },
    touch(clientX, clientY) {
      if (now !== "garage") return null;
      const box = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
      const hit = ray.intersectObject(car.group).find((h) => h.object instanceof THREE.Mesh && !h.object.material.transparent);
      if (!hit?.face || (hit.object as THREE.Mesh).material !== car.body) return null;
      const at = car.group.worldToLocal(hit.point.clone()), n = hit.face.normal;
      const face: Face = Math.abs(n.y) > 0.71 ? "top" : n.z > 0 ? "right" : "left", y = face === "top" ? at.z : at.y;
      return { face, x: at.x, y, image: car.livery.imageAt(shown, face, at.x, y) };
    },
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
      car.livery.dispose();
      other.livery.dispose();
      const drop = (m: THREE.Material) => { const { map, normalMap, roughnessMap, emissiveMap } = m as THREE.MeshStandardMaterial; [map, normalMap, roughnessMap, emissiveMap].forEach((t) => t?.dispose()); m.dispose(); };
      for (const root of [scene, outside, studio]) root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(drop);
      });
      skyLight.dispose();
      studioLight.dispose();
      // The canvas outlives each circuit: hand it back clean, or the next renderer's uploads are refused.
      renderer.resetState();
      renderer.dispose();
    },
  };
}
