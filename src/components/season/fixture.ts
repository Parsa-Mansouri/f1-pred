/** A full season of made-up gaps, to check the chart at 24 weekends. Tests and development only. */
import type { GapPoint } from "./stats";

export function sampleGap(count = 24): GapPoint[] {
  let left = 0;
  let right = 0;
  return Array.from({ length: count }, (_, i) => {
    left += 20 + ((i * 17) % 31);
    right += 20 + ((i * 29 + (i > 9 ? 13 : 3)) % 37);
    return { round: i + 1, name: `Sample Grand Prix ${i + 1}`, left, right, gap: left - right, provisional: i === count - 1 };
  });
}
