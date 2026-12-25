import { describe, expect, it } from "vitest";
import { contrast, defaultCar, inkOf, teamPaint, NUMBER_STYLES, numberColour, P22_LOOKS, parseCar, PATTERNS, TEAM_LOOKS, toneAt } from "./design";

const id = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("parseCar", () => {
  it("keeps a good design as it is", () => {
    const car = { ...defaultCar(1), images: [{ id, face: "left", x: 0.5, y: 0.4, size: 0.6, turn: 12, both: true }] };
    expect(parseCar(JSON.parse(JSON.stringify(car)), defaultCar(2))).toEqual(car);
  });

  it("falls back on anything odd", () => {
    expect(parseCar(null, defaultCar(2))).toEqual(defaultCar(2));
    const odd = parseCar({ main: "red;}</style>", number: 400, pattern: "__proto__", finish: 3, images: "no" }, defaultCar(1));
    expect(odd).toEqual({ ...defaultCar(1), number: 99 });
  });

  it("drops images with a bad id, keeps six at most and holds them on the car", () => {
    const image = { id, face: "top", x: 99, y: Number.NaN, size: 0, turn: 0, both: true };
    const { images } = parseCar({ images: [{ ...image, id: "../../secret" }, ...Array(9).fill(image)] }, defaultCar(1));
    expect(images).toHaveLength(6);
    expect(images[0]).toEqual({ id, face: "top", x: 2.8, y: 0, size: 0.12, turn: 0, both: false });
  });
});

describe("patterns", () => {
  it("knows which paint is under a spot", () => {
    expect(toneAt("plain", "side", -2.5, 0.8)).toBe("main");
    expect(toneAt("split", "side", -2.5, 0.8)).toBe("second");
    expect(toneAt("split", "side", 1, 0.4)).toBe("main");
    expect(toneAt("stripe", "top", 1.7, 0)).toBe("second");
  });

  it("keeps the number readable on every design and pattern", () => {
    for (const look of [...TEAM_LOOKS, ...P22_LOOKS]) for (const pattern of [look.pattern, ...PATTERNS]) for (const numberStyle of NUMBER_STYLES) {
      const car = { ...defaultCar(1), ...look, pattern, numberStyle };
      const [nx, ny] = teamPaint(pattern)?.number ?? [-0.95, 0.56];
      for (const [face, x, y] of [["side", nx, ny], ["left", nx, ny], ["side", -2.24, 0.74], ["left", -2.24, 0.74], ["top", 1.5, 0]] as const) {
        expect(contrast(numberColour(car, face, x, y), inkOf(car, toneAt(pattern, face, x, y)))).toBeGreaterThanOrEqual(3.4);
      }
    }
  });
});
