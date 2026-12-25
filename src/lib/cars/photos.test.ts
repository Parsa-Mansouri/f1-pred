import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { carPhoto } from "./photos";

const season = JSON.parse(readFileSync("fixtures/demo/season.json", "utf8")) as { entries: { constructorId: string; carNumber: number }[] };

it("has both pictures for every driver, and one for a stand-in", () => {
  for (const { constructorId, carNumber } of season.entries) for (const view of ["grid", "tile"] as const) {
    expect(carPhoto(view, constructorId, carNumber)).toContain(`-${carNumber}.webp`);
    for (const number of [carNumber, 99]) expect(existsSync(`public${carPhoto(view, constructorId, number)}`)).toBe(true);
  }
  expect(carPhoto("tile", "a_new_team", 4)).toBeNull();
});
