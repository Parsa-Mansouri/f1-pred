/** Surfaces drawn from noise in the browser, so nothing is downloaded: colour, bumps and shine for each. */
import * as THREE from "three";

export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function painted(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void, repeat = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Noise from 0 to 1 that repeats without a seam. Each octave is twice as fine. */
function noise(size: number, start: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size), roll = dice(seed);
  let weight = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = Math.min(size, start << o), grid = Float32Array.from({ length: cells * cells }, roll);
    for (let y = 0; y < size; y++) {
      const v = (y / size) * cells, y0 = Math.floor(v), fy = v - y0, sy = fy * fy * (3 - 2 * fy), a = y0 * cells, b = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells, x0 = Math.floor(u), fx = u - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % cells;
        const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * sx, low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * sx;
        out[y * size + x] += (top + (low - top) * sy) * weight;
      }
    }
    total += weight;
    weight *= 0.62;
  }
  return out.map((v) => v / total);
}

function pixels(size: number, at: (i: number, put: (r: number, g: number, b: number) => void) => void, colour: boolean) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) at(i, (r, g, b) => { data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = 255; });
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const normals = (height: Float32Array, size: number, strength: number) => pixels(size, (i, put) => {
  const x = i % size, y = (i / size) | 0, get = (a: number, b: number) => height[((b + size) % size) * size + ((a + size) % size)];
  const dx = (get(x - 1, y) - get(x + 1, y)) * strength, dy = (get(x, y - 1) - get(x, y + 1)) * strength, l = Math.hypot(dx, dy, 1);
  put((dx / l) * 127 + 128, (dy / l) * 127 + 128, (1 / l) * 127 + 128);
}, false);

/** Road: stones in tar, a darker and smoother line where the tyres run, patches of older surface. */
export function asphalt(size: number) {
  const fine = noise(size, 256, 2, 3), broad = noise(size, 3, 4, 8);
  const across = (i: number) => (i % size) / size;
  const rubber = (i: number) => { const u = Math.abs(across(i) - 0.5 + (broad[i] - 0.5) * 0.12); return Math.exp(-((u / 0.17) ** 2)); };
  const edge = (i: number) => { const u = across(i); return (u > 0.014 && u < 0.03) || (u > 0.97 && u < 0.986); };
  return {
    map: pixels(size, (i, put) => {
      if (edge(i)) { const v = 208 + fine[i] * 40; return put(v, v, v); }
      const v = 74 + (fine[i] - 0.5) * 46 + (broad[i] - 0.5) * 24 - rubber(i) * 30;
      put(v, v * 1.01, v * 1.045);
    }, true),
    normalMap: normals(fine, size, 2.6),
    roughnessMap: pixels(size, (i, put) => { const v = 236 - rubber(i) * 74 + (fine[i] - 0.5) * 60; put(0, Math.min(255, v), 0); }, false),
  };
}

/** Grass or gravel: a light grain to tint, and its bumps. */
export function grain(size: number, start: number, contrast: number, bump: number, seed: number) {
  const height = noise(size, start, 4, seed);
  return {
    map: pixels(size, (i, put) => { const v = Math.max(0, Math.min(255, 205 + (height[i] - 0.5) * contrast)); put(v, v, v * 0.96); }, true),
    normalMap: normals(height, size, bump),
  };
}

export function leaves(seed: number) {
  const roll = dice(seed);
  return painted(256, 256, (pen) => {
    for (let i = 0; i < 620; i++) {
      const a = roll() * 6.28, r = Math.sqrt(roll()) * 108, v = 105 + roll() * 150;
      pen.save();
      pen.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.86);
      pen.rotate(roll() * 6.28);
      pen.fillStyle = `rgb(${v * 0.94},${v},${v * 0.8})`;
      pen.beginPath();
      pen.ellipse(0, 0, 11 + roll() * 8, 2.6 + roll() * 2.4, 0, 0, 6.3);
      pen.fill();
      pen.restore();
    }
  }, false);
}

export function blades(seed: number) {
  const roll = dice(seed);
  return painted(128, 128, (pen) => {
    for (let i = 0; i < 46; i++) {
      const x = 8 + roll() * 112, h = 50 + roll() * 70, lean = (roll() - 0.5) * 44, v = 130 + roll() * 125;
      pen.fillStyle = `rgb(${v},${v},${v * 0.82})`;
      pen.beginPath();
      pen.moveTo(x - 2.6, 128);
      pen.quadraticCurveTo(x, 128 - h * 0.6, x + lean, 128 - h);
      pen.quadraticCurveTo(x + 3, 128 - h * 0.5, x + 2.6, 128);
      pen.fill();
    }
  }, false);
}

/** Sunlight glowing through thin leaves when the sun is behind them. */
export function translucent(material: THREE.MeshLambertMaterial, sun: THREE.Vector3, amount: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sunward = { value: sun };
    // Lit the same from both sides, or half the leaves would be black.
    const evenly = THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <normal_fragment_begin>", evenly)
      .replace("#include <common>", "#include <common>\nuniform vec3 sunward;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float through = max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(sunward, 0.)).xyz)), 0.);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1., .55) * (pow(through, 3.) * ${amount.toFixed(2)} + ${(amount * 0.12).toFixed(3)});`);
  };
  return material;
}

/** Light catching the outline of the car. */
export function rimLit(material: THREE.MeshPhysicalMaterial, colour: string, amount: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColour = { value: new THREE.Color(colour) };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rimColour;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += rimColour * pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.) * ${amount.toFixed(2)};`);
  };
  return material;
}

/** Haze that settles in low ground and glows towards the sun, in place of the flat built-in fog. */
export function thickAir(sun: THREE.Vector3, glow: string) {
  const c = new THREE.Color(glow), v = (n: number) => n.toFixed(4);
  THREE.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\nvarying vec3 vAir;\n#endif";
  THREE.ShaderChunk.fog_vertex = "#ifdef USE_FOG\nvAir = (inverse(viewMatrix) * mvPosition).xyz;\n#endif";
  THREE.ShaderChunk.fog_pars_fragment = "#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vAir;\n#endif";
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    vec3 air = vAir - cameraPosition; float far = length(air);
    float low = exp(-max(vAir.y, 0.) * .012);
    float haze = 1. - exp(-max(far - fogNear * .25, 0.) / fogFar * (1.1 + low * 1.5));
    float facing = pow(max(dot(air / max(far, .001), vec3(${v(sun.x)}, ${v(sun.y)}, ${v(sun.z)})), 0.), 5.);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, vec3(${v(c.r)}, ${v(c.g)}, ${v(c.b)}), facing * .6), clamp(haze, 0., .94));
  #endif`;
}
