/** Paints a design onto the bodywork. The paint is projected from both sides and from above, so any car model can wear it. */
import * as THREE from "three";
import { INK, inkOf, numberColour, sideShapes, teamPaint, topShapes, type CarDesign, type CarImage, type Face } from "@/lib/cars/design";

// The picture holds three strips: right side, left side, top. Metres, matching the car.
const X0 = -2.95, LONG = 5.9, HIGH = 1.25, WIDE = 2;
const TALL = HIGH * 2 + WIDE;

/** Where a design's images come from. They are private, so the address checks who is asking. */
export const imageUrl = (id: string) => `/api/car-image/${id}`;

export interface Livery {
  draw(design: CarDesign, selected: number | null): void;
  /** Projects the painted picture onto the material. The mesh must be in car space already.
      `carbon` is shader code for `bool bareCarbon(vec3 p, vec3 n)`, the parts left unpainted, and `bool isHalo(vec3 p)`. */
  apply(material: THREE.MeshPhysicalMaterial, carbon: string): void;
  /** The topmost image under a spot. */
  imageAt(design: CarDesign, face: Face, x: number, y: number): number | null;
  dispose(): void;
}

export function createLivery(pixels: number, onChange: () => void): Livery {
  const canvas = document.createElement("canvas"), scale = pixels / LONG;
  canvas.width = pixels;
  canvas.height = Math.round(TALL * scale);
  const pen = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas), halo = { value: new THREE.Color() };
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 16 });

  const pictures = new Map<string, HTMLImageElement>();
  let last: [CarDesign, number | null] | null = null;
  function picture(id: string) {
    let image = pictures.get(id);
    if (!image) {
      image = new Image();
      image.onload = () => { if (last) { draw(...last); onChange(); } };
      image.src = imageUrl(id);
      pictures.set(id, image);
    }
    return image.complete && image.naturalWidth ? image : null;
  }

  /** Car metres to picture pixels. Each side reads the right way round when you look at it. */
  const spot = (face: Face, x: number, y: number): [number, number] =>
    face === "right" ? [(x - X0) * scale, (HIGH - y) * scale]
    : face === "left" ? [(LONG - (x - X0)) * scale, (HIGH * 2 - y) * scale]
    : [(x - X0) * scale, (HIGH * 2 + WIDE / 2 + y) * scale];
  const FACE_BOX: Record<Face, [number, number]> = { right: [0, HIGH], left: [HIGH, HIGH], top: [HIGH * 2, WIDE] };

  function within(face: Face, paint: () => void) {
    const [top, high] = FACE_BOX[face];
    pen.save();
    pen.beginPath();
    pen.rect(0, top * scale, pixels, high * scale);
    pen.clip();
    paint();
    pen.restore();
  }

  function drawNumber(design: CarDesign, face: Face, x: number, y: number, size: number, turn = 0) {
    const [px, py] = spot(face, x, y), colour = numberColour(design, face === "right" ? "side" : face, x, y), h = size * scale;
    pen.save();
    pen.translate(px, py);
    pen.rotate(turn);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `${design.numberStyle === "outline" ? 700 : 800} ${h}px Archivo, sans-serif`;
    const text = String(design.number), y0 = h * 0.06;
    if (design.numberStyle === "plate") {
      pen.fillStyle = "#ffffff";
      pen.beginPath();
      pen.arc(0, 0, h * 0.74, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = INK;
      pen.scale(0.86, 0.86);
      pen.fillText(text, 0, y0);
    } else if (design.numberStyle === "outline") {
      pen.strokeStyle = colour;
      pen.lineWidth = h * 0.075;
      pen.lineJoin = "round";
      pen.strokeText(text, 0, y0);
    } else {
      if (design.numberStyle === "slanted") pen.transform(1, 0, -0.24, 1, 0, 0);
      pen.fillStyle = colour;
      pen.fillText(text, 0, y0);
    }
    pen.restore();
  }

  /** An image that shows on both sides is drawn twice, never mirrored, so words stay readable. */
  const facesOf = (image: CarImage): Face[] => (image.both && image.face !== "top" ? ["left", "right"] : [image.face]);

  function draw(design: CarDesign, selected: number | null) {
    last = [design, selected];
    halo.value.set(inkOf(design, teamPaint(design.pattern)?.halo ?? "#101215"));
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = design.main;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    for (const face of ["right", "left", "top"] as const) {
      within(face, () => {
        if (design.pattern === "fade") {
          const fade = pen.createLinearGradient(spot(face, 1.1, 0)[0], 0, spot(face, -1.5, 0)[0], 0);
          fade.addColorStop(0, design.main);
          fade.addColorStop(1, design.second);
          pen.fillStyle = fade;
          pen.fillRect(0, 0, canvas.width, canvas.height);
        }
        for (const { tone, points } of face === "top" ? topShapes(design.pattern) : sideShapes(design.pattern, face === "left")) {
          pen.fillStyle = inkOf(design, tone);
          pen.beginPath();
          for (const [x, y] of points) pen.lineTo(...spot(face, x, y));
          pen.fill();
        }
        if (face === "top") drawNumber(design, face, 1.5, 0, 0.21, -Math.PI / 2);
        else { drawNumber(design, face, ...(teamPaint(design.pattern)?.number ?? [-0.95, 0.56, 0.24] as const)); drawNumber(design, face, -2.24, 0.74, 0.2); }
      });
    }
    design.images.forEach((image, i) => {
      const source = picture(image.id);
      if (!source) return;
      for (const face of facesOf(image)) within(face, () => {
        const w = image.size * scale, h = (w * source.naturalHeight) / source.naturalWidth;
        pen.translate(...spot(face, image.x, image.y));
        pen.rotate((image.turn * Math.PI) / 180);
        pen.drawImage(source, -w / 2, -h / 2, w, h);
        if (i !== selected) return;
        for (const [colour, dash] of [[INK, []], ["#ffffff", [scale * 0.03, scale * 0.03]]] as const) {
          pen.strokeStyle = colour;
          pen.lineWidth = scale * 0.009;
          pen.setLineDash([...dash]);
          pen.strokeRect(-w / 2, -h / 2, w, h);
        }
      });
    });
    texture.needsUpdate = true;
  }

  return {
    draw,
    apply(material, carbon) {
      const before = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        shader.uniforms.livery = { value: texture };
        shader.uniforms.halo = halo;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vBodyAt; varying vec3 vBodyUp;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBodyAt = position; vBodyUp = normal;");
        const n = (v: number) => v.toFixed(5);
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>\nuniform sampler2D livery; uniform vec3 halo; varying vec3 vBodyAt; varying vec3 vBodyUp;${carbon}`)
          .replace("#include <map_fragment>", `
            float bodyU = (vBodyAt.x - ${n(X0)}) / ${n(LONG)}, bodyV = clamp(${n(HIGH)} - vBodyAt.y, .004, ${n(HIGH - 0.004)});
            vec3 seenRight = texture2D(livery, vec2(bodyU, bodyV / ${n(TALL)})).rgb;
            vec3 seenLeft = texture2D(livery, vec2(1. - bodyU, (${n(HIGH)} + bodyV) / ${n(TALL)})).rgb;
            vec3 seenTop = texture2D(livery, vec2(bodyU, (${n(HIGH * 2)} + clamp(vBodyAt.z + ${n(WIDE / 2)}, .004, ${n(WIDE - 0.004)})) / ${n(TALL)})).rgb;
            vec3 bodyN = normalize(vBodyUp);
            float fromTop = smoothstep(.68, .74, abs(bodyN.y));
            // Thin curved parts would flicker between the two pictures: the front wing keeps the top one, the floor's edge the side one.
            if (vBodyAt.x > 2.05) { if (abs(vBodyAt.z) > .16) fromTop = 1.; } else if (vBodyAt.y < .3) fromTop = 0.;
            diffuseColor.rgb *= mix(bodyN.z > 0. ? seenRight : seenLeft, seenTop, fromTop);
            float bare = bareCarbon(vBodyAt, bodyN) ? 1. : 0.;
            diffuseColor.rgb = isHalo(vBodyAt) ? halo : mix(diffuseColor.rgb, vec3(.012, .014, .017), bare);`)
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .5, bare);")
          .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - bare;")
          .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - bare * .75;\n#endif");
      };
    },
    imageAt(design, face, x, y) {
      for (let i = design.images.length - 1; i >= 0; i--) {
        const image = design.images[i], source = picture(image.id);
        if (!source || !facesOf(image).includes(face)) continue;
        const [ax, ay] = spot(face, x, y), [bx, by] = spot(face, image.x, image.y), a = (-image.turn * Math.PI) / 180;
        const dx = ((ax - bx) * Math.cos(a) - (ay - by) * Math.sin(a)) / scale, dy = ((ax - bx) * Math.sin(a) + (ay - by) * Math.cos(a)) / scale;
        const high = (image.size * source.naturalHeight) / source.naturalWidth;
        // A little generous, so small images are still easy to grab.
        if (Math.abs(dx) <= image.size / 2 + 0.04 && Math.abs(dy) <= high / 2 + 0.04) return i;
      }
      return null;
    },
    dispose() { last = null; pictures.clear(); texture.dispose(); },
  };
}
