import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import outlines from "@/data/outlines.json";
import { LOCATIONS, placeFor } from "./places";

describe("places", () => {
  const demo = JSON.parse(readFileSync("fixtures/demo/season.json", "utf8")) as { weekends: { location: string }[] };

  it("draws every weekend of the season", () => {
    expect(LOCATIONS).toHaveLength(24);
    for (const { location } of demo.weekends) expect(LOCATIONS).toContain(location);
  });

  it.each(LOCATIONS)("%s has a sound track", (location) => {
    const { track } = placeFor(location), file = `src/data/tracks/${track}.json`;
    expect(existsSync(file)).toBe(true);
    const data = JSON.parse(readFileSync(file, "utf8")), n = data.line.length;
    expect(outlines).toHaveProperty(track);
    expect(data.length).toBeGreaterThan(3200);
    expect(data.length).toBeLessThan(7100);
    expect(data.centre).toHaveLength(n * 3);
    expect(data.room.map((side: number[]) => side.length)).toEqual([n, n]);
    expect([...data.centre, ...data.speed, ...data.bend].every(Number.isFinite)).toBe(true);
    expect(Math.min(...data.speed)).toBeGreaterThan(5);
  });

  it("borrows Portimão for an unknown circuit", () => {
    expect(placeFor("Somewhere").track).toBe("portimao");
  });
});
