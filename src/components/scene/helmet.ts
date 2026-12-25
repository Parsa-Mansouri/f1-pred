/** A full-face helmet: a ball drawn out at the chin, narrowed at the sides and cut flat at the neck. About one unit in radius, facing x. */
import * as THREE from "three";
import { paintHelmet, type Helmet } from "@/lib/cars/helmets";

export function helmetShape(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(1, 72, 48), at = ball.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    const low = THREE.MathUtils.smoothstep(-y, 0.05, 0.75), front = Math.max(0, x);
    x *= 1.1 + low * front * 0.2 - (x < 0 ? low * 0.12 : 0);
    z *= 0.86 - low * 0.05;
    // The visor sits a little flat, and the crown trails back.
    if (y > -0.3 && y < 0.35 && front > 0) x -= 0.05 * front * (1 - Math.abs(y) / 0.35);
    if (y > 0.3 && x < 0) x *= 1.06;
    y = Math.max(-0.8, y * 1.02);
    at.setXYZ(i, x, y, z);
  }
  ball.computeVertexNormals();
  // The two edges of the picture meet at the back: give them one direction, or a seam shows.
  const n = ball.getAttribute("normal"), row = 73;
  for (let y = 0; y <= 48; y++) {
    const a = y * row, b = a + 72, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return ball;
}

/** The painted shell. `set` repaints it. */
export function helmetPaint(width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width / 2;
  const pen = canvas.getContext("2d")!, map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 });
  let last = "";
  return {
    material,
    set(helmet: Helmet) {
      const key = JSON.stringify(helmet);
      if (key === last) return;
      last = key;
      paintHelmet(pen, helmet, width);
      map.needsUpdate = true;
    },
  };
}
