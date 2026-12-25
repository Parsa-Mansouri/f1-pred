import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLand, dip, edges, layTown, Plots } from "./land";
import { LOCATIONS, placeFor } from "./places";
import { Track } from "./track";

const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe("land", () => {
  it.each(LOCATIONS)("%s: nothing on the road", (location) => {
    const place = placeFor(location), track = new Track(JSON.parse(readFileSync(`src/data/tracks/${place.track}.json`, "utf8")));
    const land = buildLand(track, place, 1), e = edges(track, place);
    // Every metre and a half across and every two along, finer than the land is corrected.
    let worst = -Infinity;
    for (let i = 0; i < track.n; i++) for (let o = -e.wall; o <= e.wall; o += 1.5) for (const half of [0, 0.5]) {
      const side = track.clear(i, o), a = track.beside(i, side), b = track.beside(i + 1, side), [x, y, z] = a.map((v, k) => v + (b[k] - v) * half);
      worst = Math.max(worst, land.floor(x, z) - y + dip(e, Math.abs(side)));
    }
    expect(worst, "land above the road").toBeLessThan(-0.02);

    // Two cars fit side by side, and it is no wider than a real circuit.
    expect(track.road * 2).toBeGreaterThan(9);
    expect(track.road * 2).toBeLessThan(15.1);
    if (!place.skyline) return;
    const town = layTown(track, place, land, new Plots(), 1, dice(5));
    if (place.streets) expect(town.length).toBeGreaterThan(150);
    for (const block of town) {
      const [cos, sin] = [Math.cos(block.turn), -Math.sin(block.turn)];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1]]) {
        const x = block.x + (cos * a * block.wide - sin * b * block.deep) / 2, z = block.z + (sin * a * block.wide + cos * b * block.deep) / 2;
        expect(track.nearest(x, z).d).toBeGreaterThan(e.wall + 2);
      }
    }
  });
});
