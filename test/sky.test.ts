import { expect, it } from 'vitest';
import { contrast, inkFor, lookFor, luminance, STOPS } from '../src/scene/sky';

/** The lowest contrast between the word and the sky behind it, from just above its top edge to just below its foot. */
function lowest(height: number, morning: number) {
  const look = lookFor({ height, morning }), ink = luminance(inkFor(look));
  let low = 99;
  for (let y = 0.4; y <= 0.53; y += 0.01) {
    const i = STOPS.findIndex((s) => s > y), t = (y - STOPS[i - 1]!) / (STOPS[i]! - STOPS[i - 1]!);
    const back = look.sky[i]!.map((v, k) => look.sky[i - 1]![k]! * (1 - t) + v * t) as [number, number, number];
    low = Math.min(low, contrast(ink, luminance(back)));
  }
  return low;
}
const heights = Array.from({ length: 1300 }, (_, i) => -40 + i / 10);

it.each([['mornings', 1], ['evenings', 0], ['around a low noon', 0.5]])('the word is readable at every height of the sun, %s', (_, morning) => {
  const weak = heights.filter((h) => lowest(h, morning) < 4.5);
  expect(weak).toEqual([]);
});
