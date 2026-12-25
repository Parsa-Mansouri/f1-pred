import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { lookout } from "./lookout";
import { LOCATIONS, placeFor } from "./places";
import { Track } from "./track";

it.each(LOCATIONS)("%s: trackside cameras are found, and quickly", (location) => {
  const place = placeFor(location), track = new Track(JSON.parse(readFileSync(`src/data/tracks/${place.track}.json`, "utf8")));
  let found = 0, tries = 0;
  const began = performance.now();
  for (let s = 0; s < track.data.length; s += 250) { tries++; if (lookout(track, place, s, 100, 260, 1.35)) found++; }
  const each = (performance.now() - began) / tries;
  expect(found / tries).toBeGreaterThan(0.3);
  expect(each).toBeLessThan(60);
});
