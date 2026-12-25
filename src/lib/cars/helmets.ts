/** Helmets: the two players' own, and one for each driver in their 2026 colours. No sponsors or copied artwork. */

export const HELMET_PATTERNS = ["plain", "band", "crown", "flash", "rings", "petals", "halves", "chevron"] as const;
export type HelmetPattern = (typeof HELMET_PATTERNS)[number];
export interface Helmet { main: string; second: string; accent: string; pattern: HelmetPattern }

const helmet = (main: string, second: string, accent: string, pattern: HelmetPattern): Helmet => ({ main, second, accent, pattern });
export const defaultHelmet = (slot: 1 | 2) => (slot === 1 ? helmet("#0b6b4f", "#f2f4f5", "#e8c23a", "flash") : helmet("#e2622b", "#141a21", "#f2f4f5", "crown"));

export const DRIVER_HELMETS: Record<string, Helmet> = {
  albon: helmet("#f5f6f7", "#2a3fb5", "#d8202c", "petals"),
  alonso: helmet("#1c7fd6", "#ffdf1f", "#d6202a", "flash"),
  antonelli: helmet("#f3eee9", "#e2552f", "#2450a6", "crown"),
  arvid_lindblad: helmet("#f1f3f4", "#2387d4", "#e3d62a", "petals"),
  bearman: helmet("#2342b4", "#dbe63c", "#f4f6f7", "crown"),
  bortoleto: helmet("#f6f7f7", "#f3da2b", "#1f9a4c", "crown"),
  bottas: helmet("#18243a", "#3f74ad", "#d3dbe1", "rings"),
  colapinto: helmet("#f7f8f8", "#7cc6f1", "#14181d", "band"),
  gasly: helmet("#37b3e6", "#f6f7f8", "#14264f", "band"),
  hadjar: helmet("#17131f", "#6d3cc6", "#f2d620", "flash"),
  hamilton: helmet("#f6d812", "#17181a", "#d6101c", "flash"),
  hulkenberg: helmet("#f3f4f5", "#ee452b", "#15171a", "chevron"),
  lawson: helmet("#efa5ca", "#f8f8f8", "#c02a78", "band"),
  leclerc: helmet("#f6f6f5", "#de1122", "#14161a", "rings"),
  max_verstappen: helmet("#f6f6f4", "#d8182a", "#17244f", "petals"),
  norris: helmet("#a5ea22", "#14181a", "#e9f7c4", "petals"),
  perez: helmet("#c9ef2c", "#f5f6f6", "#15181b", "flash"),
  piastri: helmet("#1b2430", "#ff8a1c", "#58c1ea", "flash"),
  rafael_camara: helmet("#d5111d", "#f5f5f4", "#2f9e44", "crown"),
  russell: helmet("#138fa8", "#14191d", "#f1f4f5", "chevron"),
  sainz: helmet("#2145a8", "#ee5f2a", "#ffd021", "flash"),
  stroll: helmet("#121417", "#3b4148", "#0c8a72", "flash"),
};

/** A picture of a driver's helmet, or null for a driver who hasn't got one yet. */
export const helmetPhoto = (driverId: string): string | null => (Object.hasOwn(DRIVER_HELMETS, driverId) ? `/helmets/${driverId}.webp` : null);

export function parseHelmet(value: unknown, fallback: Helmet): Helmet {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const colour = (x: unknown, or: string) => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : or);
  return {
    main: colour(v.main, fallback.main), second: colour(v.second, fallback.second), accent: colour(v.accent, fallback.accent),
    pattern: HELMET_PATTERNS.includes(v.pattern as HelmetPattern) ? (v.pattern as HelmetPattern) : fallback.pattern,
  };
}

/** Paints the whole shell, unrolled, on a picture 1024 by 512: the front in the middle, the crown along the top. */
export function paintHelmet(pen: CanvasRenderingContext2D, { main, second, accent, pattern }: Helmet, width: number) {
  const W = 1024, H = 512, shape = (colour: string, points: [number, number][]) => {
    pen.fillStyle = colour;
    pen.beginPath();
    points.forEach(([x, y]) => pen.lineTo(x, y));
    pen.fill();
  };
  const bar = (colour: string, y: number, h: number) => { pen.fillStyle = colour; pen.fillRect(0, y, W, h); };
  /** On both sides of the head, mirrored about the front. */
  const sides = (colour: string, points: [number, number][]) => { shape(colour, points); shape(colour, points.map(([x, y]) => [W - x, y])); };
  pen.setTransform(width / W, 0, 0, width / W, 0, 0);
  bar(main, 0, H);
  if (pattern === "band") { bar(second, 150, 44); bar(second, 318, 44); bar(accent, 194, 9); bar(accent, 309, 9); }
  if (pattern === "crown") { bar(second, 0, 138); bar(accent, 138, 14); bar(second, 338, 12); }
  if (pattern === "rings") for (const [i, y] of [22, 58, 94, 130, 166].entries()) bar(i % 2 ? accent : second, y, 18);
  if (pattern === "petals") {
    for (let i = 0; i < 12; i++) { const x = (i / 12) * W; shape(second, [[x + 8, 0], [x + 78, 0], [x + 62, 120], [x + 43, 176], [x + 24, 120]]); }
    bar(accent, 0, 26); bar(second, 340, 14);
  }
  if (pattern === "halves") { pen.fillStyle = second; pen.fillRect(0, 0, W / 2, H); pen.fillStyle = accent; pen.fillRect(W / 2 - 13, 0, 26, H); pen.fillRect(0, 0, 13, H); pen.fillRect(W - 13, 0, 13, H); }
  if (pattern === "chevron") {
    sides(second, [[W / 2, 60], [W / 2, 150], [300, 214], [0, 300], [0, 210], [300, 124]]);
    sides(accent, [[W / 2, 160], [W / 2, 178], [300, 242], [0, 328], [0, 310], [300, 224]]);
  }
  if (pattern === "flash") {
    sides(second, [[330, 214], [330, 300], [190, 352], [0, 372], [0, 300], [120, 268], [60, 262], [200, 222]]);
    sides(accent, [[330, 196], [330, 210], [200, 218], [40, 258], [0, 262], [0, 236], [180, 200]]);
    shape(second, [[W / 2 - 60, 0], [W / 2 + 60, 0], [W / 2 + 34, 170], [W / 2 - 34, 170]]);
  }
  // Visor, its frame, the vents under it and the dark edge at the neck.
  const visor = (x: number, y: number, w: number, h: number, r: number) => { pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fill(); };
  pen.fillStyle = "#0c0f13";
  visor(W / 2 - 205, 200, 410, 104, 44);
  const glass = pen.createLinearGradient(0, 208, 0, 296);
  glass.addColorStop(0, "#38424e"); glass.addColorStop(0.35, "#171c23"); glass.addColorStop(1, "#0a0c10");
  pen.fillStyle = glass;
  visor(W / 2 - 196, 208, 392, 88, 38);
  pen.fillStyle = "#0c0f13";
  for (const x of [-46, 14]) visor(W / 2 + x, 332, 32, 9, 4);
  bar("#0c0f13", 398, H - 398);
}
