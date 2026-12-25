/** Pictures of the P22 car in each team's paint, in public/cars. No real team artwork. */
const NUMBERS: Record<string, readonly number[]> = {
  alpine: [43, 10], aston_martin: [14, 18], audi: [5, 27], cadillac: [77, 11], ferrari: [44, 16], haas: [87, 51],
  mclaren: [4, 81], mercedes: [12, 63], rb: [41, 30], red_bull: [6, 3], williams: [23, 55],
};

/** `grid` is the car from above, nose up. `tile` is from the front corner. A new number gets the car without one; a new team gets none. */
export function carPhoto(view: "grid" | "tile", constructorId: string, number: number): string | null {
  const known = Object.hasOwn(NUMBERS, constructorId) ? NUMBERS[constructorId] : null;
  return known && `/cars/${view}-${constructorId}${known.includes(number) ? `-${number}` : ""}.webp`;
}
