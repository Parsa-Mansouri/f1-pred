/** What a player's car looks like. Pure: shared by the garage, the 3D paint and the server. */
import { defaultHelmet, parseHelmet, type Helmet } from "./helmets";
import { TEAM_PAINT, TEAM_PATTERNS, type TeamPattern } from "./teams";

export const PATTERNS = ["plain", "split", "spear", "stripe", "sweep", "low", "fade", "hoops"] as const;
export const FINISHES = ["gloss", "matte", "metallic"] as const;
export const NUMBER_STYLES = ["bold", "slanted", "outline", "plate"] as const;
export const FACES = ["left", "right", "top"] as const;
/** The ones to choose from, and each team's own layout, which comes with its ready-made design. */
export type Pattern = (typeof PATTERNS)[number] | TeamPattern;
export type Finish = (typeof FINISHES)[number];
export type NumberStyle = (typeof NUMBER_STYLES)[number];
export type Face = (typeof FACES)[number];

/** Metres on the car: x runs to the nose, y is height on the sides and the distance to the right on top. */
export interface CarImage { id: string; face: Face; x: number; y: number; size: number; turn: number; both: boolean }

export interface CarDesign {
  main: string;
  second: string;
  accent: string;
  finish: Finish;
  pattern: Pattern;
  number: number;
  numberStyle: NumberStyle;
  images: CarImage[];
  helmet: Helmet;
}
export type Cars = Record<string, CarDesign>;

export const MAX_IMAGES = 6;
export const LIMITS = { x: [-2.8, 2.8], side: [0.05, 1.15], top: [-0.9, 0.9], size: [0.12, 1.8], turn: [-180, 180] } as const;
export const INK = "#141a21";

export const isImageId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export const defaultCar = (slot: 1 | 2): CarDesign =>
  slot === 1
    ? { main: "#0b6b4f", second: "#f2f4f5", accent: "#e8c23a", finish: "gloss", pattern: "spear", number: 22, numberStyle: "bold", images: [], helmet: defaultHelmet(1) }
    : { main: "#e2622b", second: "#141a21", accent: "#f2f4f5", finish: "gloss", pattern: "split", number: 7, numberStyle: "bold", images: [], helmet: defaultHelmet(2) };

/** Never trusts what was stored: anything odd falls back, so one bad value can't break the other player's page. */
export function parseCar(value: unknown, fallback: CarDesign): CarDesign {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const colour = (x: unknown, or: string) => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : or);
  const one = <T extends string>(x: unknown, of: readonly T[], or: T) => (of.includes(x as T) ? (x as T) : or);
  const within = (x: unknown, [min, max]: readonly [number, number], or: number) =>
    typeof x === "number" && Number.isFinite(x) ? Math.round(Math.min(max, Math.max(min, x)) * 1000) / 1000 : or;
  const images = (Array.isArray(v.images) ? v.images : []).flatMap((raw): CarImage[] => {
    const i = (raw ?? {}) as Record<string, unknown>;
    if (!isImageId(i.id)) return [];
    const face = one(i.face, FACES, "right");
    return [{
      id: i.id, face, x: within(i.x, LIMITS.x, 0), y: within(i.y, face === "top" ? LIMITS.top : LIMITS.side, face === "top" ? 0 : 0.5),
      size: within(i.size, LIMITS.size, 0.5), turn: within(i.turn, LIMITS.turn, 0), both: i.both === true && face !== "top",
    }];
  });
  return {
    main: colour(v.main, fallback.main), second: colour(v.second, fallback.second), accent: colour(v.accent, fallback.accent),
    finish: one(v.finish, FINISHES, fallback.finish), pattern: one<Pattern>(v.pattern, [...PATTERNS, ...TEAM_PATTERNS], fallback.pattern),
    number: Math.round(within(v.number, [1, 99], fallback.number)), numberStyle: one(v.numberStyle, NUMBER_STYLES, fallback.numberStyle),
    images: images.slice(0, MAX_IMAGES), helmet: parseHelmet(v.helmet, fallback.helmet),
  };
}

/* ---------- Ready-made ---------- */

type Look = Pick<CarDesign, "main" | "second" | "accent" | "finish" | "pattern">;
const look = (name: string, main: string, second: string, accent: string, pattern: Pattern, finish: Finish = "gloss"): Look & { name: string } =>
  ({ name, main, second, accent, pattern, finish });

/** Each team's 2026 car, colour for colour. The 2027 cars aren't out yet. No logos or sponsors. */
export const TEAM_LOOKS = [
  look("Alpine", "#0b5fdc", "#f272b6", "#0c1530", "alpine"),
  look("Aston Martin", "#045c4e", "#101312", "#cfe01e", "aston", "matte"),
  look("Audi", "#b9bbb9", "#111214", "#ff3b1c", "audi", "metallic"),
  look("Cadillac", "#e6e8e9", "#131416", "#b4b8bb", "cadillac"),
  look("Ferrari", "#dc0614", "#f6f6f4", "#ffd21f", "ferrari"),
  look("Haas", "#f4f5f6", "#131517", "#e00d1f", "haas"),
  look("McLaren", "#ff8000", "#14161a", "#36b4e8", "mclaren"),
  look("Mercedes", "#111315", "#c6cbcd", "#00c9b5", "mercedes"),
  look("Racing Bulls", "#f7f8fa", "#1c3da6", "#e3092b", "racingbulls"),
  look("Red Bull", "#152c8c", "#dc0a2d", "#ffc61a", "redbull"),
  look("Williams", "#0f55dc", "#4db2f6", "#edf1f5", "williams"),
];
export const P22_LOOKS = [
  look("Pit board", "#141a21", "#f0b429", "#f2f4f5", "hoops", "matte"),
  look("Night lap", "#241a4d", "#18b7b0", "#f26fa7", "sweep", "metallic"),
  look("Sunday best", "#efe9dc", "#0b6b4f", "#c23b22", "stripe"),
  look("Rain tyre", "#5b7486", "#dfe7ec", "#1f6fd1", "hoops"),
  look("Late sun", "#f2992e", "#8f1d3c", "#ffe3b0", "fade"),
  look("Blueprint", "#1d4f91", "#ffffff", "#9fd0ff", "stripe", "matte"),
];

/* ---------- Pattern shapes ---------- */

export type Tone = "main" | "second" | "accent";
/** A tone follows the player's colours. A code is a team's fourth colour and stays as it is. */
export interface Shape { tone: Tone | `#${string}`; points: [number, number][] }
export type Side = "side" | "left" | "top";
export const inkOf = (design: Pick<CarDesign, Tone>, tone: Shape["tone"]) => (tone === "main" || tone === "second" || tone === "accent" ? design[tone] : tone);
export const teamPaint = (pattern: Pattern) => (Object.hasOwn(TEAM_PAINT, pattern) ? TEAM_PAINT[pattern as TeamPattern] : null);
const NOSE = 3, TAIL = -3, ROOF = 1.3;

/** Bands across the car: from and to along the length at ground level, leaning forward with height. */
const BANDS: Partial<Record<Pattern, { lean: number; bands: [Tone, number, number][] }>> = {
  split: { lean: 0.55, bands: [["second", TAIL * 2, -0.75], ["accent", -0.75, -0.66]] },
  spear: { lean: -0.5, bands: [["second", 1.95, NOSE * 2], ["accent", 1.84, 1.95]] },
  sweep: { lean: 0.9, bands: [["second", -1.75, -0.95], ["accent", -0.85, -0.72], ["second", -0.62, -0.42]] },
  hoops: { lean: 0, bands: [["second", -2.8, -2.56], ["second", -1.6, -1.4], ["second", -1.2, -1], ["accent", -0.8, -0.72], ["second", 1.5, 1.66], ["second", 1.8, 1.96]] },
};
const box = (tone: Tone, x0: number, x1: number, y0: number, y1: number): Shape => ({ tone, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

/** Shapes seen from the side, in x and height. A fade has none: it is a gradient. */
export function sideShapes(pattern: Pattern, left = false): Shape[] {
  const team = teamPaint(pattern);
  if (team) return (left && team.left) || team.side;
  if (pattern === "low") return [box("second", TAIL, NOSE, 0, 0.4), box("accent", TAIL, NOSE, 0.4, 0.435)];
  if (pattern === "stripe") return [box("second", TAIL, NOSE, 0.42, 0.52), box("accent", TAIL, NOSE, 0.38, 0.4)];
  const set = BANDS[pattern];
  return (set?.bands ?? []).map(([tone, from, to]) => ({ tone, points: [[from, 0], [to, 0], [to + set!.lean * ROOF, ROOF], [from + set!.lean * ROOF, ROOF]] }));
}

/** The same shapes carried over the top, in x and distance from the middle. The body is about 0.75 m high there. */
export function topShapes(pattern: Pattern): Shape[] {
  const team = teamPaint(pattern);
  if (team) return team.top;
  if (pattern === "stripe") return [box("second", TAIL, NOSE, -0.09, 0.09), box("accent", TAIL, NOSE, -0.125, -0.105), box("accent", TAIL, NOSE, 0.105, 0.125)];
  const set = BANDS[pattern];
  return (set?.bands ?? []).map(([tone, from, to]) => {
    const middle = set!.lean * 0.75, edge = set!.lean * 0.4;
    return { tone, points: [[from + edge, -1], [from + middle, 0], [from + edge, 1], [to + edge, 1], [to + middle, 0], [to + edge, -1]] };
  });
}

/** Which paint is under a spot, so the number can stand out from it. */
export function toneAt(pattern: Pattern, face: Side, x: number, y: number): Shape["tone"] {
  if (pattern === "fade") return x < -0.4 ? "second" : "main";
  let tone: Shape["tone"] = "main";
  for (const shape of face === "top" ? topShapes(pattern) : sideShapes(pattern, face === "left")) {
    let inside = false;
    shape.points.forEach(([x1, y1], i) => {
      const [x0, y0] = shape.points[(i || shape.points.length) - 1];
      if (y1 > y !== y0 > y && x < ((x0 - x1) * (y - y1)) / (y0 - y1) + x1) inside = !inside;
    });
    if (inside) tone = shape.tone;
  }
  return tone;
}

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** The car's own colours first, then white or ink: whichever can be read there. */
export function numberColour(design: CarDesign, face: Side, x: number, y: number): string {
  const under = inkOf(design, toneAt(design.pattern, face, x, y));
  return [design.second, design.accent, design.main].find((c) => contrast(c, under) >= 3.5) ?? (contrast("#ffffff", under) > contrast(INK, under) ? "#ffffff" : INK);
}
