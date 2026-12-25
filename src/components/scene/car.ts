/** The car: "F1 2026 concept" by Qvist_designs (CC BY), slimmed down by scripts/build-car.mjs, plus a driver, paint and lights. */
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { CarDesign } from "@/lib/cars/design";
import { createLivery, type Livery } from "./livery";
import { rimLit } from "./surfaces";

export interface Car {
  group: THREE.Group;
  spin: THREE.Object3D[];
  steer: THREE.Object3D[];
  /** `selected` outlines one image while it is being placed. */
  setDesign(design: CarDesign, selected: number | null): void;
  livery: Livery;
  /** The bodywork, which images can go on. */
  body: THREE.Material;
  /** Full detail up close, the simple body from further away. */
  setDistance(metres: number): void;
  /** Lights the rear lamp while the car slows down. */
  setBrake(on: boolean): void;
}
export const WHEEL = 0.359;

interface Parts { body: THREE.BufferGeometry; light: THREE.BufferGeometry; front: THREE.BufferGeometry; rear: THREE.BufferGeometry; frontAt: number[]; rearAt: number[] }

export async function loadCar(): Promise<Parts> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/car.glb");
  scene.updateMatrixWorld(true);
  const part = (name: string) => {
    let mesh: THREE.Mesh | undefined, at: number[] = [];
    scene.getObjectByName(name)?.traverse((o) => {
      if (o instanceof THREE.Mesh) mesh = o;
      if (Array.isArray(o.userData.at)) at = o.userData.at;
    });
    if (!mesh) throw new Error(`The car model has no ${name}`);
    // Unpacked into plain metres, because the paint is placed by position.
    const geometry = new THREE.BufferGeometry().setIndex(mesh.geometry.index);
    for (const key of ["position", "normal"]) {
      const from = mesh.geometry.getAttribute(key), to = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i++) { to[i * 3] = from.getX(i); to[i * 3 + 1] = from.getY(i); to[i * 3 + 2] = from.getZ(i); }
      geometry.setAttribute(key, new THREE.BufferAttribute(to, 3));
    }
    return { geometry: geometry.applyMatrix4(mesh.matrixWorld), at };
  };
  const front = part("front"), rear = part("rear");
  return { body: part("body").geometry, light: part("light").geometry, front: front.geometry, rear: rear.geometry, frontAt: front.at, rearAt: rear.at };
}

/** Which bodywork stays bare carbon, by where it is on the car. In metres: x to the nose, y up, z to the right. */
const CARBON = `
  bool bareCarbon(vec3 p, vec3 n) {
    float x = p.x, y = p.y, z = abs(p.z);
    if (y < .115 && x < 2.05) return true;                                    // floor
    if (x > .66 && x < 1.24 && z > .7) return true;                           // boards behind the front wheels
    if (x > 1.08 && x < 2.08 && z > .245 - .09 * (x - 1.)) return true;       // front suspension and brakes
    if (x > 2.52 && z > .15 && z < .62) return true;                          // front wing, lowest element
    if (x > -.12 && x < .95 && y > (x > .55 && z < .1 ? .7 : .75)) return true; // halo
    if (x > -.1 && x < .62 && z < .24 && y < .645) return true;               // inside the cockpit
    if (x > .5 && x < .74 && z > .45 && y > .64) return true;                 // mirrors
    if (y > 1.02 || (y > .8 && x > -.34 && n.x > .7)) return true;            // camera and air intake
    if (x < -2.08 && z > .34 && y > .3) return false;                         // rear wing ends
    if (x < -2.2 && y > .72) return false;                                    // rear wing flap
    if (x < -1.92) return true;                                               // rear wing blade, diffuser and gearbox
    if (x < -1.28 && z > .275 + .1 * (x + 1.28)) return true;                 // rear suspension and brakes
    return x < -1.72 && y < .6;
  }`;

/** `onPaint` runs when an image arrives after the car was drawn. */
export function buildCar(parts: Parts, design: CarDesign, pixels: number, onPaint: () => void): Car {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const livery = createLivery(pixels, onPaint);
  const body = rimLit(new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 }), "#cfe4ff", 0.14);
  livery.apply(body, CARBON);
  const close = add(parts.body, body), far = add(parts.light, body);
  // The shadow comes from the simple body. This copy draws nothing else.
  const shadow = add(parts.light, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  close.castShadow = far.castShadow = shadow.receiveShadow = false;
  far.visible = false;

  const trim = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: "#121519", roughness: 0.45 });
  const visor = new THREE.MeshPhysicalMaterial({ color: "#0b0e12", roughness: 0.08, metalness: 0.4, clearcoat: 1 });
  add(new THREE.CapsuleGeometry(0.15, 0.16, 6, 16), dark, 0.14, 0.56).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.128, 32, 24), trim, 0.17, 0.775).scale.set(1.12, 1.02, 0.94);
  add(new THREE.SphereGeometry(0.1305, 32, 12, Math.PI * 0.64, Math.PI * 0.72, 1.22, 0.46), visor, 0.17, 0.775).scale.set(1.12, 1.02, 0.94);

  const lamp = new THREE.MeshStandardMaterial({ color: "#3a0508", emissive: "#ff1a12", emissiveIntensity: 0 });
  add(new THREE.BoxGeometry(0.03, 0.13, 0.08), lamp, -2.46, 0.34);

  /** A soft round picture, for the shade under the floor and the lamp's glow. */
  const disc = (stops: [number, string][]) => {
    const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
    canvas.width = canvas.height = 128;
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([at, colour]) => fade.addColorStop(at, colour));
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  };
  const shade = disc([[0.1, "rgba(8,10,14,.85)"], [0.55, "rgba(8,10,14,.6)"], [1, "rgba(8,10,14,0)"]]);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  patch.position.set(0.1, 0.012, 0);
  group.add(patch);
  const light = disc([[0, "rgba(255,60,40,1)"], [0.2, "rgba(255,60,40,.55)"], [1, "rgba(255,60,40,0)"]]);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: light, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.set(-2.52, 0.34, 0);
  glow.scale.setScalar(0.85);
  group.add(glow);

  // One material for tyre, marking and cover, told apart by the distance from the middle.
  const ring = { value: new THREE.Color() };
  const wheel = new THREE.MeshStandardMaterial();
  wheel.onBeforeCompile = (shader) => {
    shader.uniforms.ring = ring;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHubAt; varying vec3 vHubUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHubAt = position; vHubUp = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 ring; varying vec3 vHubAt; varying vec3 vHubUp;")
      .replace("#include <map_fragment>", `
        float hubR = length(vHubAt.xy), turnAt = atan(vHubAt.y, vHubAt.x), cover = step(hubR, .232);
        float mark = step(.284, hubR) * step(hubR, .299) * step(.6, abs(vHubUp.z)) * step(.42, abs(sin(turnAt)));
        float spoke = step(.86, cos(turnAt * 5.)) * step(.09, hubR) * step(hubR, .19);
        vec3 metal = mix(vec3(.035, .04, .047), ring, max(step(.205, hubR) * step(hubR, .219), spoke * .9));
        diffuseColor.rgb = mix(mix(vec3(.011), vec3(.72, .5, .05), mark), metal, cover);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.86, .34, cover);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = cover * .45;");
  };
  const spin: THREE.Object3D[] = [], steer: THREE.Object3D[] = [];
  for (const [geometry, at, steers] of [[parts.front, parts.frontAt, true], [parts.rear, parts.rearAt, false]] as const) for (const side of [1, -1]) {
    const hub = new THREE.Group(), flat = new THREE.Group(), turning = new THREE.Group(), tyre = new THREE.Mesh(geometry, wheel);
    tyre.castShadow = tyre.receiveShadow = true;
    // The left wheels are the right ones turned round.
    tyre.rotation.x = -Math.PI / 2;
    if (side < 0) tyre.rotateY(Math.PI);
    turning.add(tyre);
    flat.rotation.x = Math.PI / 2;
    flat.add(turning);
    hub.position.set(at[0], at[1], at[2] * side);
    hub.add(flat);
    group.add(hub);
    spin.push(turning);
    if (steers) steer.push(hub);
  }

  const setDesign = (next: CarDesign, selected: number | null) => {
    livery.draw(next, selected);
    trim.color.set(next.accent);
    ring.value.set(next.accent);
    // Never quite zero: without any lacquer three.js swaps the shader, which stalls the picture.
    const [roughness, metalness, clearcoat] = { gloss: [0.42, 0.1, 1], matte: [0.72, 0, 0.01], metallic: [0.3, 0.7, 1] }[next.finish];
    Object.assign(body, { roughness, metalness, clearcoat });
  };
  setDesign(design, null);
  return { group, spin, steer, livery, body, setDesign, setDistance: (metres) => { far.visible = metres > 28; close.visible = !far.visible; }, setBrake: (on) => { lamp.emissiveIntensity = on ? 6 : 0.4; glow.visible = on; } };
}
