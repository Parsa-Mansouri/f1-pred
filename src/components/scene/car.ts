/** A stand-in car made of simple shapes, until the real model is in. Same interface: a group, wheels that spin, wheels that steer. */
import * as THREE from "three";
import { rimLit } from "./surfaces";

export interface Paint { main: string; second: string; number: number }
export interface Car {
  group: THREE.Group;
  spin: THREE.Object3D[];
  steer: THREE.Object3D[];
  setPaint(paint: Paint): void;
  /** Lights the rear lamp while the car slows down. */
  setBrake(on: boolean): void;
}
export const WHEEL = 0.36;

type Ring = [x: number, y: number, h: number, w: number, z?: number];

export function buildCar(paint: Paint): Car {
  const group = new THREE.Group();
  const mat = (color: string | number, roughness: number, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...extra });
  const body = rimLit(mat(paint.main, 0.42, 0.1, { clearcoat: 1, clearcoatRoughness: 0.05 }), "#cfe4ff", 0.14);
  const trim = mat(paint.second, 0.35, 0, { clearcoat: 1 });
  const carbon = mat(0x15181c, 0.5, 0.2);
  const rubber = mat(0x18191b, 0.88);
  const rim = mat(0x2b2f34, 0.35, 0.8);
  const band = mat(0xe8c23a, 0.6);

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  /** Skins a row of rounded sections into one body. */
  const loft = (rings: Ring[], material: THREE.Material) => {
    const around = 32, along = 9, spans = rings.length - 1, total = spans * along;
    const path = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[1], r[4] ?? 0)));
    const size = (k: 2 | 3, t: number) => {
      const i = Math.min(spans - 1, Math.floor(t)), f = t - i;
      return rings[i][k] + (rings[i + 1][k] - rings[i][k]) * f * f * (3 - 2 * f);
    };
    const v: number[] = [], ix: number[] = [];
    for (let j = 0; j <= total; j++) {
      const t = j / along, p = path.getPoint(t / spans);
      for (let i = 0; i < around; i++) {
        const a = (i / around) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        v.push(p.x, p.y + Math.sign(s) * Math.abs(s) ** 0.72 * size(2, t), p.z + Math.sign(c) * Math.abs(c) ** 0.72 * size(3, t));
      }
    }
    for (let j = 0; j < total; j++) for (let i = 0; i < around; i++) {
      const a = j * around + i, b = j * around + ((i + 1) % around);
      ix.push(a, a + around, b, b, a + around, b + around);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    geometry.setIndex(ix);
    geometry.computeVertexNormals();
    return add(geometry, material);
  };
  const tube = (points: [number, number, number][], radius: number) =>
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 32, radius, 10), carbon);
  const blade = (x: number, y: number, width: number, chord: number, tilt: number, material: THREE.Material) => {
    add(new THREE.BoxGeometry(chord, 0.022, width), material, x, y).rotation.z = tilt;
  };

  loft([[2.85, 0.25, 0.04, 0.1], [2.35, 0.31, 0.08, 0.15], [1.6, 0.42, 0.14, 0.2], [0.9, 0.49, 0.19, 0.28], [0.3, 0.5, 0.2, 0.35], [-0.35, 0.5, 0.21, 0.36], [-1.2, 0.45, 0.17, 0.26], [-2.3, 0.38, 0.09, 0.1]], body);
  loft([[-0.18, 0.78, 0.2, 0.17], [-0.38, 0.86, 0.23, 0.17], [-0.8, 0.78, 0.25, 0.15], [-1.4, 0.62, 0.19, 0.1], [-2.15, 0.47, 0.08, 0.05]], body);
  for (const z of [1, -1]) {
    loft([[0.42, 0.44, 0.13, 0.16, 0.5 * z], [0.2, 0.44, 0.17, 0.26, 0.55 * z], [-0.4, 0.42, 0.18, 0.27, 0.54 * z], [-1.05, 0.34, 0.13, 0.19, 0.45 * z], [-1.75, 0.25, 0.06, 0.1, 0.32 * z]], body);
    add(new THREE.BoxGeometry(0.52, 0.22, 0.025), trim, 2.68, 0.24, 0.95 * z);
    add(new THREE.BoxGeometry(0.56, 0.72, 0.025), body, -2.48, 0.79, 0.52 * z);
  }
  const floor = new THREE.Shape([[1.1, 0.35], [0.5, 0.78], [-1.2, 0.8], [-1.75, 0.52], [-2.2, 0.5], [-2.2, -0.5], [-1.75, -0.52], [-1.2, -0.8], [0.5, -0.78], [1.1, -0.35]].map((p) => new THREE.Vector2(p[0], p[1])));
  add(new THREE.ExtrudeGeometry(floor, { depth: 0.05, bevelEnabled: false }), carbon, 0, 0.15).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.27, 24, 16), carbon, 0.13, 0.66).scale.set(1.25, 0.3, 0.85);
  add(new THREE.SphereGeometry(0.145, 28, 20), trim, -0.02, 0.8);
  add(new THREE.SphereGeometry(0.149, 28, 12, Math.PI * 0.62, Math.PI * 0.76, 1.2, 0.5), carbon, -0.02, 0.8);
  tube([[-0.32, 0.86, 0.25], [0, 0.95, 0.27], [0.3, 0.96, 0.17], [0.42, 0.95, 0], [0.3, 0.96, -0.17], [0, 0.95, -0.27], [-0.32, 0.86, -0.25]], 0.032);
  tube([[0.42, 0.95, 0], [0.52, 0.82, 0], [0.66, 0.66, 0]], 0.026);
  blade(2.82, 0.17, 1.9, 0.34, -0.05, carbon);
  blade(2.62, 0.23, 1.86, 0.2, -0.25, body);
  blade(2.46, 0.3, 1.8, 0.16, -0.42, trim);
  blade(-2.42, 0.97, 1.02, 0.36, -0.12, carbon);
  blade(-2.6, 1.08, 1.02, 0.22, -0.5, trim);
  blade(-2.4, 0.48, 0.8, 0.24, -0.2, carbon);
  add(new THREE.BoxGeometry(0.12, 0.5, 0.04), carbon, -2.32, 0.7);

  const lamp = new THREE.MeshStandardMaterial({ color: "#3a0508", emissive: "#ff1a12", emissiveIntensity: 0 });
  add(new THREE.BoxGeometry(0.03, 0.2, 0.09), lamp, -2.44, 0.36);

  // The soft dark patch where the floor nearly touches the road.
  const under = document.createElement("canvas");
  under.width = under.height = 128;
  const ink = under.getContext("2d")!, fade = ink.createRadialGradient(64, 64, 12, 64, 64, 64);
  [[0, 0.85], [0.55, 0.6], [1, 0]].forEach(([at, a]) => fade.addColorStop(at, `rgba(8,10,14,${a})`));
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 128, 128);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(under), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  patch.position.y = 0.012;
  group.add(patch);

  // The lamp's glow, drawn as a soft disc instead of blurring the whole picture.
  const halo = document.createElement("canvas");
  halo.width = halo.height = 64;
  const pen = halo.getContext("2d")!, soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 1], [0.2, 0.55], [1, 0]].forEach(([at, a]) => soft.addColorStop(at, `rgba(255,60,40,${a})`));
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(halo), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.set(-2.56, 0.36, 0);
  glow.scale.setScalar(0.95);
  group.add(glow);

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  for (const z of [1, -1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.5 }));
    plate.position.set(-2.48, 0.88, 0.536 * z);
    if (z < 0) plate.rotation.y = Math.PI;
    group.add(plate);
  }

  const spin: THREE.Object3D[] = [], steer: THREE.Object3D[] = [];
  const wheel = (x: number, z: number, width: number, steers: boolean) => {
    const h = width / 2, hub = new THREE.Group(), turning = new THREE.Group();
    const profile = [[0.2, -h], [0.31, -h], [0.35, -h + 0.03], [WHEEL, -h + 0.07], [WHEEL, h - 0.07], [0.35, h - 0.03], [0.31, h], [0.2, h]].map((p) => new THREE.Vector2(p[0], p[1]));
    const tyre = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), rubber);
    tyre.castShadow = true;
    turning.add(tyre, new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, width * 0.86, 36), rim));
    for (const s of [h, -h]) {
      const line = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.011, 8, 48), band);
      line.rotation.x = Math.PI / 2;
      line.position.y = s;
      turning.add(line);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, spoke = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.026), trim);
        spoke.position.set(Math.cos(a) * 0.115, s * 0.88, Math.sin(a) * 0.115);
        spoke.rotation.y = -a;
        turning.add(spoke);
      }
    }
    const flat = new THREE.Group();
    flat.rotation.x = Math.PI / 2;
    flat.add(turning);
    hub.position.set(x, WHEEL, z);
    hub.add(flat);
    group.add(hub);
    spin.push(turning);
    if (steers) steer.push(hub);
  };
  for (const z of [1, -1]) {
    wheel(1.72, 0.8 * z, 0.31, true);
    wheel(-1.78, 0.76 * z, 0.4, false);
    for (const [ax, ay, bx, by] of [[1.5, 0.5, 1.72, 0.46], [1.95, 0.4, 1.74, 0.46], [1.5, 0.32, 1.72, 0.27], [1.98, 0.3, 1.74, 0.27]]) tube([[ax, ay, 0.16 * z], [bx, by, 0.66 * z]], 0.014);
    for (const [ax, ay, bx, by] of [[-1.45, 0.5, -1.76, 0.46], [-2.05, 0.42, -1.8, 0.46], [-1.45, 0.28, -1.76, 0.27], [-2.05, 0.28, -1.8, 0.27]]) tube([[ax, ay, 0.1 * z], [bx, by, 0.58 * z]], 0.016);
  }

  const setPaint = (next: Paint) => {
    body.color.set(next.main);
    trim.color.set(next.second);
    const pen = canvas.getContext("2d")!;
    pen.clearRect(0, 0, 256, 128);
    pen.fillStyle = next.second;
    pen.font = "800 112px Archivo, sans-serif";
    pen.textAlign = "center";
    pen.fillText(String(next.number), 128, 104);
    texture.needsUpdate = true;
  };
  setPaint(paint);
  return { group, spin, steer, setPaint, setBrake: (on) => { lamp.emissiveIntensity = on ? 6 : 0.4; glow.visible = on; } };
}
