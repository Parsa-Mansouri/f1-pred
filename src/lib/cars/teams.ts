/** Where each 2026 team puts its colours, drawn by hand from photos. Colours and shapes only: no logos or sponsors.
    x runs to the nose in metres. On the sides y is height; on top it is the distance from the middle, right side positive. */
import type { Shape } from "./design";

export const TEAM_PATTERNS = ["alpine", "aston", "audi", "cadillac", "ferrari", "haas", "mclaren", "mercedes", "racingbulls", "redbull", "williams"] as const;
export type TeamPattern = (typeof TEAM_PATTERNS)[number];

export interface TeamPaint {
  side: Shape[];
  /** Only when the two sides differ. */
  left?: Shape[];
  top: Shape[];
  halo?: Shape["tone"];
  /** The ring on the wheels. The accent unless the real ones are plain. */
  rim?: Shape["tone"];
  /** The side number: x, height above the ground and size. */
  number?: [number, number, number];
}

type P = [number, number];
const CARBON = "#101215", FRONT = 2.08;
const poly = (tone: Shape["tone"], ...points: P[]): Shape => ({ tone, points });
const box = (tone: Shape["tone"], x0: number, x1: number, y0: number, y1: number) => poly(tone, [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
/** The same shape on both halves of the top. */
const both = (tone: Shape["tone"], ...points: P[]): Shape[] => [poly(tone, ...points), poly(tone, ...points.map(([x, y]): P => [x, -y]))];
/** A closed shape with rounded edges, through every point. */
function flow(tone: Shape["tone"], ...points: P[]): Shape {
  const n = points.length, out: P[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    for (let t = 0; t < 1; t += 0.125) {
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  }
  return { tone, points: out };
}
/** Dark lower bodywork, climbing towards the back as the sidepod undercuts. */
const sill = (tone: Shape["tone"], front: number, back: number) => poly(tone, [1.3, 0], [1.3, front - 0.04], [0.4, front], [-0.9, back], [-2.05, back + 0.08], [-2.05, 0]);
const frontWing = (tone: Shape["tone"]) => both(tone, [FRONT, 0.16], [3, 0.16], [3, 1], [FRONT, 1]);
const rearWing = (tone: Shape["tone"]) => [box(tone, -3, -2.06, -1, 1)];
const rearEnds = (tone: Shape["tone"]) => box(tone, -3, -2.06, 0, 1.3);

export const TEAM_PAINT: Record<TeamPattern, TeamPaint> = {
  alpine: {
    halo: "second", rim: "#30363d",
    side: [
      sill(CARBON, 0.24, 0.24), box("second", 1.2, 3, 0.44, 0.7), poly("second", [2.35, 0.2], [3, 0.2], [3, 0.5], [2.55, 0.5]),
      flow("second", [-0.95, 0.24], [-1.15, 0.5], [-1.5, 0.86], [-1.95, 0.8], [-2, 0.24]), poly("accent", [-1.55, 0.2], [-1.75, 0.95], [-2.05, 0.95], [-2.05, 0.2]), rearEnds("second"),
    ],
    top: [
      poly("second", [3, -0.09], [3, 0.09], [1.1, 0.13], [0.75, 0.2], [0.75, -0.2], [1.1, -0.13]), ...both("second", [-0.95, 0.3], [-0.6, 0.8], [-2.05, 0.8], [-2.05, 0.1]),
      box("accent", -2.05, -1.6, -0.4, 0.4), ...frontWing(CARBON), ...both("second", [2.2, 0.55], [2.85, 0.55], [2.85, 1], [2.2, 1]), ...rearWing("accent"),
    ],
  },
  aston: {
    side: [sill(CARBON, 0.33, 0.26), poly("accent", [1.3, 0.29], [0.4, 0.33], [-0.9, 0.26], [-0.9, 0.275], [0.4, 0.348], [1.3, 0.305]), rearEnds(CARBON)],
    top: [...frontWing(CARBON), ...rearWing(CARBON), box("main", -2.6, -2.3, -0.42, 0.42)],
  },
  audi: {
    halo: "main", rim: "#4a4f55", number: [-0.62, 0.52, 0.2],
    side: [
      sill("second", 0.2, 0.2), poly("accent", [0.62, 0.25], [0.42, 0.25], [0.3, 0.6], [0.55, 0.6]), poly("accent", [-0.95, 0.1], [-1.42, 0.98], [-1.72, 0.98], [-1.35, 0.1]),
      poly("second", [-1.32, 0.1], [-1.68, 0.98], [-2.05, 1.1], [-2.05, 0.1]), rearEnds("second"),
    ],
    top: [
      poly("accent", [-1.02, -0.8], [-1.38, 0], [-1.02, 0.8], [-1.32, 0.8], [-1.64, 0], [-1.32, -0.8]), poly("second", [-1.32, -0.8], [-1.64, 0], [-1.32, 0.8], [-2.05, 0.8], [-2.05, -0.8]),
      ...both("accent", [0.6, 0.28], [0.6, 0.8], [0.42, 0.8], [0.42, 0.28]), box("accent", -0.42, -0.28, -0.12, 0.12), ...both("second", [FRONT, 0.72], [3, 0.72], [3, 1], [FRONT, 1]), ...rearWing("second"), box("accent", -2.52, -2.42, -0.3, 0.3),
    ],
  },
  cadillac: {
    halo: "main", number: [-0.72, 0.52, 0.2],
    // Black on the right, white on the left, each breaking up into dashes at the back.
    side: [box("second", -3, 3, 0, 1.3), ...[0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82].map((y, i) => box("main", -2.05, -1.18 - [0.3, 0.1, 0.42, 0.18, 0.36, 0.05, 0.28][i], y, y + 0.045)), rearEnds("main")],
    left: [sill("second", 0.27, 0.2), ...[0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82].map((y, i) => box("second", -2.05, -1.18 - [0.2, 0.3, 0.1, 0.42, 0.18, 0.36, 0.05, 0.28][i], y, y + 0.045)), rearEnds("second")],
    top: [box("second", -3, 3, 0, 1), ...frontWing("second"), poly("main", [FRONT, -0.16], [2.7, -0.16], [2.7, -1], [FRONT, -1]), box("second", -3, -2.06, -1, 0), box("main", -3, -2.06, 0, 1)],
  },
  ferrari: {
    rim: "#30363d", number: [-0.78, 0.44, 0.2],
    side: [
      sill(CARBON, 0.22, 0.2), flow("second", [0.98, 0.7], [0.6, 0.6], [0.1, 0.58], [-0.45, 0.6], [-1, 0.68], [-1.32, 0.86], [-1.2, 1.25], [0.2, 1.25], [0.9, 0.95]), rearEnds(CARBON),
    ],
    top: [flow("second", [1, 0], [0.75, 0.26], [0.2, 0.36], [-0.5, 0.24], [-1.15, 0.12], [-1.35, 0], [-1.15, -0.12], [-0.5, -0.24], [0.2, -0.36], [0.75, -0.26]), ...frontWing(CARBON), ...rearWing(CARBON)],
  },
  haas: {
    halo: "main", rim: "#30363d", number: [-0.72, 0.42, 0.2],
    side: [
      sill("second", 0.22, 0.2), poly("accent", [3, 0.25], [3, 0.31], [1.1, 0.56], [0.55, 0.65], [0.75, 0.55], [1.3, 0.49]), poly("second", [3, 0.22], [3, 0.25], [1.3, 0.49], [0.75, 0.55], [0.8, 0.52], [1.3, 0.46]),
      poly("accent", [0, 0.6], [-1.75, 0.82], [-1.95, 0.7], [-1.3, 0.62]), poly("second", [0, 0.6], [-1.3, 0.62], [-1.95, 0.7], [-1.95, 0.66], [-1.3, 0.59]),
      poly("accent", [-0.1, 0.84], [-0.5, 0.82], [-0.6, 1.2], [-0.1, 1.2]), poly("second", [-0.5, 0.82], [-0.95, 0.8], [-1.15, 1.2], [-0.6, 1.2]), rearEnds("accent"),
    ],
    top: [
      box("accent", 2.7, 3, -0.16, 0.16), ...both("accent", [2.3, 0.13], [1, 0.22], [0.7, 0.34], [2.3, 0.2]), box("accent", -0.5, -0.1, -0.13, 0.13), box("second", -0.95, -0.5, -0.12, 0.12),
      ...both("accent", [2.12, 0.5], [2.5, 0.5], [2.5, 0.78], [2.2, 0.78]), ...both("second", [FRONT, 0.78], [3, 0.78], [3, 1], [FRONT, 1]), box("accent", -3, -2.06, -1, 1), box("second", -2.62, -2.42, -0.45, 0.45),
    ],
  },
  mclaren: {
    number: [-1.36, 0.56, 0.18],
    side: [
      sill("second", 0.3, 0.24), poly("second", [0.95, 0.3], [0.62, 0.72], [-0.12, 0.72], [-0.42, 0.3]), poly("second", [-0.5, 0.62], [-0.72, 1.2], [-1.62, 1.2], [-1.05, 0.62]),
      poly("second", [-1.05, 0.62], [-0.5, 0.62], [-0.3, 0.52], [-0.95, 0.52]), poly("second", [-1.72, 0.24], [-1.86, 0.7], [-2.05, 0.7], [-2.05, 0.24]),
    ],
    top: [
      ...both("second", [0.95, 0.24], [0.7, 0.85], [-0.15, 0.85], [-0.1, 0.24]), poly("second", [-0.55, -0.2], [-0.55, 0.2], [-1.45, 0.12], [-1.45, -0.12]), box("second", 2.72, 3, -0.16, 0.16),
      ...frontWing("second"), ...both("main", [2.15, 0.42], [2.55, 0.34], [2.55, 0.78], [2.15, 0.84]), box("second", -2.34, -2.06, -1, 1),
    ],
  },
  mercedes: {
    rim: "#30363d", number: [-1.42, 0.62, 0.15],
    side: [
      poly("second", [3, 0.36], [1.2, 0.58], [0.85, 0.72], [3, 0.72]), poly("accent", [3, 0.32], [3, 0.36], [1.2, 0.58], [0.5, 0.66], [0.5, 0.62], [1.2, 0.53]),
      poly("accent", [0.42, 0.63], [-0.42, 0.63], [-0.68, 0.46], [-1.5, 0.5], [-1.95, 0.72], [-1.95, 0.66], [-1.5, 0.44], [-0.72, 0.4], [-0.5, 0.57], [0.42, 0.58]),
      ...[0, 1, 2, 3].map((i) => poly("second", [-0.52 - i * 0.17, 0.62], [-0.61 - i * 0.17, 0.62], [-0.75 - i * 0.16, 0.5], [-0.66 - i * 0.16, 0.5])), rearEnds("main"),
    ],
    top: [
      poly("second", [3, -0.1], [3, 0.1], [1.2, 0.14], [0.8, 0.1], [0.8, -0.1], [1.2, -0.14]), ...both("accent", [3, 0.1], [1.2, 0.14], [0.6, 0.27], [0.6, 0.31], [1.2, 0.18], [3, 0.14]),
      ...both("accent", [-0.4, 0.52], [-1.5, 0.3], [-1.5, 0.26], [-0.4, 0.46]), ...both("second", [2.1, 0.8], [2.7, 0.8], [2.7, 0.84], [2.1, 0.84]), box("accent", -2.5, -2.44, -0.45, 0.45),
    ],
  },
  racingbulls: {
    rim: "#dfe3e6", number: [-0.62, 0.45, 0.2],
    side: [
      sill("second", 0.24, 0.22), poly("second", [3, 0.26], [3, 0.32], [1.3, 0.5], [0.7, 0.52], [0.7, 0.42], [1.3, 0.42]), flow("second", [-0.95, 0.22], [-1.15, 0.45], [-1.4, 0.72], [-2.02, 0.9], [-2.02, 0.2]),
      flow("#ffc61a", [0.25, 0.7], [-0.2, 0.68], [-0.62, 0.76], [-0.72, 1.2], [0.2, 1.2]), flow("accent", [-0.42, 0.78], [-0.75, 0.72], [-1.38, 0.76], [-1.3, 1], [-0.6, 1.05]), box("#ffc61a", 2.62, 3, 0, 0.6), poly("accent", [2.62, 0], [2.4, 0], [2.28, 0.6], [2.62, 0.6]), rearEnds("second"),
    ],
    top: [
      ...both("second", [2.3, 0.11], [1.1, 0.19], [0.75, 0.3], [2.3, 0.2]), flow("#ffc61a", [0.28, 0], [0.1, 0.3], [-0.5, 0.24], [-0.72, 0], [-0.5, -0.24], [0.1, -0.3]), flow("accent", [-0.42, 0], [-0.62, 0.17], [-1.1, 0.15], [-1.38, 0], [-1.1, -0.15], [-0.62, -0.17]),
      ...both("second", [-0.72, 0.3], [-1.1, 0.5], [-1.5, 0.45], [-1.42, 0.1], [-2.05, 0.05], [-2.05, 0.8], [-1.55, 0.8]), ...both("second", [0.62, 0.62], [0.62, 0.85], [0.2, 0.85]), box("#ffc61a", 2.62, 3, -0.16, 0.16), box("accent", 2.36, 2.62, -0.16, 0.16),
      ...both(CARBON, [FRONT, 0.76], [3, 0.76], [3, 1], [FRONT, 1]), ...both("second", [2.4, 0.18], [2.5, 0.18], [2.5, 0.76], [2.4, 0.76]), box("second", -2.32, -2.06, -1, 1),
    ],
  },
  redbull: {
    rim: "#2f57d8", number: [-1.42, 0.55, 0.17],
    side: [
      sill(CARBON, 0.34, 0.3), flow("accent", [0.12, 0.72], [-0.25, 0.7], [-0.72, 0.76], [-0.85, 1.2], [0.1, 1.2]), flow("second", [-0.4, 0.86], [-0.58, 0.72], [-0.88, 0.76], [-1.02, 0.66], [-1.3, 0.73], [-1.62, 0.7], [-1.45, 0.86], [-1, 1.02], [-0.58, 1.1]),
      box("accent", 2.3, 3, 0, 0.7), flow("second", [2.62, 0.3], [2.4, 0.28], [2.22, 0.4], [2.02, 0.38], [2.12, 0.5], [2.02, 0.6], [2.4, 0.56], [2.62, 0.46]), rearEnds(CARBON),
    ],
    top: [
      box("accent", 2.3, 3, -0.16, 0.16), flow("second", [2.62, 0], [2.45, 0.1], [2.1, 0.12], [2.2, 0], [2.1, -0.12], [2.45, -0.1]), flow("accent", [0.05, 0], [-0.1, 0.2], [-0.6, 0.18], [-0.8, 0], [-0.6, -0.18], [-0.1, -0.2]),
      flow("second", [-0.45, 0], [-0.65, 0.14], [-1.2, 0.13], [-1.55, 0], [-1.2, -0.13], [-0.65, -0.14]), ...both("second", [2.12, 0.2], [2.42, 0.2], [2.34, 0.5], [2.12, 0.5]), ...both(CARBON, [2.6, 0.16], [3, 0.16], [3, 1], [2.6, 1]), ...rearWing(CARBON), box("second", -2.5, -2.38, -0.4, 0.4),
    ],
  },
  williams: {
    number: [-1.45, 0.6, 0.17],
    side: [
      sill(CARBON, 0.3, 0.2), poly("accent", [3, 0.3], [3, 0.335], [1.2, 0.5], [0.7, 0.53], [0.7, 0.5], [1.2, 0.465]), poly("second", [0.5, 0.32], [0.28, 0.6], [-0.75, 0.6], [-1.15, 0.27]),
      poly("accent", [-0.62, 0.23], [-1.2, 0.46], [-1.78, 0.5], [-2, 0.2]), poly("#b8713c", [-0.14, 0.86], [-0.42, 0.86], [-0.46, 1.2], [-0.14, 1.2]), poly(CARBON, [-0.42, 0.86], [-0.72, 0.86], [-0.8, 1.2], [-0.46, 1.2]), rearEnds("accent"),
    ],
    top: [
      box("accent", 2.62, 3, -0.16, 0.16), ...both("accent", [2.62, 0.1], [1.2, 0.17], [0.7, 0.28], [0.7, 0.31], [1.2, 0.2], [2.62, 0.13]), ...both("second", [0.45, 0.42], [0.25, 0.85], [-1, 0.85], [-1.25, 0.36], [-0.6, 0.42]),
      ...both("accent", [-1, 0.62], [-1.3, 0.36], [-1.9, 0.3], [-1.9, 0.8], [-1, 0.85]), box("#b8713c", -0.42, -0.14, -0.12, 0.12), ...frontWing(CARBON), ...rearWing(CARBON),
    ],
  },
};
