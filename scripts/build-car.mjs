// Turns Qvist_designs' "F1 2026 concept (polygon model)" (CC BY, Sketchfab) into the small model the site loads.
// Usage: node scripts/build-car.mjs <downloaded.glb>
// It joins the file's chunks, separates the wheels from the body, works out smooth and sharp edges, and thins it out.
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const source = process.argv[2], target = "public/models/car.glb";
if (!source) throw new Error("Give the path of the downloaded .glb file.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

// Millimetres with the nose at -x and up at z, to metres with the nose at +x and up at y, wheels on the ground.
const place = (x, y, z) => [(1645 - x) / 1000, (z + 30.8) / 1000, y / 1000];
const pos = [], tris = [], seen = new Map();
for (const mesh of (await io.read(source)).getRoot().listMeshes()) for (const part of mesh.listPrimitives()) {
  const a = part.getAttribute("POSITION").getArray(), index = part.getIndices().getArray(), id = new Uint32Array(a.length / 3);
  for (let i = 0; i < id.length; i++) {
    const key = `${Math.round(a[i * 3] * 50)},${Math.round(a[i * 3 + 1] * 50)},${Math.round(a[i * 3 + 2] * 50)}`;
    if (!seen.has(key)) { seen.set(key, pos.length / 3); pos.push(...place(a[i * 3], a[i * 3 + 1], a[i * 3 + 2])); }
    id[i] = seen.get(key);
  }
  for (let t = 0; t < index.length; t += 3) {
    const [x, y, z] = [id[index[t]], id[index[t + 1]], id[index[t + 2]]];
    if (x !== y && y !== z && x !== z) tris.push(x, y, z);
  }
}

// Pieces that share no corner are separate parts.
const up = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
for (let t = 0; t < tris.length; t += 3) for (const k of [1, 2]) up[top(tris[t + k])] = top(tris[t]);
const pieces = new Map();
for (let t = 0; t < tris.length; t += 3) {
  const root = top(tris[t]);
  if (!pieces.has(root)) pieces.set(root, []);
  pieces.get(root).push(tris[t], tris[t + 1], tris[t + 2]);
}
const box = (list) => {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const i of list) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], pos[i * 3 + d]); hi[d] = Math.max(hi[d], pos[i * 3 + d]); }
  return { lo, hi, mid: lo.map((v, d) => (v + hi[d]) / 2) };
};
// `light` is the body again, much simpler: for shadows, and for when the car is far away.
const parts = { body: [], light: [], front: [], rear: [] };
for (const list of pieces.values()) {
  const { lo, hi, mid } = box(list), wheel = hi[1] - lo[1] > 0.6 && hi[0] - lo[0] < 0.8;
  if (!wheel) for (const i of list) parts.body.push(i);
  // The left wheels are the right ones turned round.
  else if (mid[2] > 0) parts[mid[0] > 0 ? "front" : "rear"] = list;
}

parts.light = parts.body;

/** Smooth where the surface curves, sharp where it folds. */
function finish(list, share, centre) {
  const faces = list.length / 3, n = new Float32Array(list.length), around = new Map();
  for (let f = 0; f < faces; f++) {
    const p = [0, 1, 2].map((k) => [0, 1, 2].map((d) => pos[list[f * 3 + k] * 3 + d]));
    const u = [0, 1, 2].map((d) => p[1][d] - p[0][d]), v = [0, 1, 2].map((d) => p[2][d] - p[0][d]);
    n.set([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f * 3);
    for (let k = 0; k < 3; k++) { const i = list[f * 3 + k]; if (!around.has(i)) around.set(i, []); around.get(i).push(f); }
  }
  const size = (f) => Math.hypot(n[f * 3], n[f * 3 + 1], n[f * 3 + 2]) || 1e-12, fold = Math.cos((32 * Math.PI) / 180);
  const P = [], N = [], ix = new Uint32Array(list.length), made = new Map();
  for (let c = 0; c < list.length; c++) {
    const f = Math.floor(c / 3), i = list[c], sum = [0, 0, 0];
    for (const g of around.get(i)) {
      const dot = (n[f * 3] * n[g * 3] + n[f * 3 + 1] * n[g * 3 + 1] + n[f * 3 + 2] * n[g * 3 + 2]) / size(f) / size(g);
      if (dot > fold) for (let d = 0; d < 3; d++) sum[d] += n[g * 3 + d];
    }
    const long = Math.hypot(...sum) || 1, unit = sum.map((v) => v / long), key = `${i},${unit.map((v) => Math.round(v * 12)).join()}`;
    if (!made.has(key)) { made.set(key, P.length / 3); P.push(...[0, 1, 2].map((d) => pos[i * 3 + d] - centre[d])); N.push(...unit); }
    ix[c] = made.get(key);
  }
  const position = new Float32Array(P), normal = new Float32Array(N);
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(ix, position, 3, normal, 3, [0.4, 0.4, 0.4], null, Math.floor((ix.length * share) / 3) * 3, 0.02);
  return { position, normal, index: kept };
}

const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
for (const [name, share] of [["body", 0.2], ["light", 0.022], ["front", 0.13], ["rear", 0.11]]) {
  const wheel = name === "front" || name === "rear", { mid } = box(parts[name]);
  const { position, normal, index } = finish(parts[name], share, wheel ? [mid[0], mid[1], mid[2]] : [0, 0, 0]);
  const primitive = doc.createPrimitive()
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(position).setBuffer(buffer))
    .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(normal).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(index).setBuffer(buffer));
  // Where a wheel sits is kept beside it, because packing changes the node's own position.
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setExtras(wheel ? { at: mid.map((v) => +v.toFixed(4)) } : {}));
  console.log(name, parts[name].length / 3, "to", index.length / 3, "triangles", wheel ? mid.map((v) => v.toFixed(3)).join(" ") : "");
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 10 }));
await io.write(target, doc);
