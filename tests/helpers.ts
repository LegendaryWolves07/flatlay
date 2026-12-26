import type { Category, Item } from '../src/types';
let n = 0;
export const item = (category: Category, over: Partial<Item> = {}): Item => ({
  id: `i${++n}`, name: '', category, colour: 'blue', status: 'owned', variant: 'original',
  sizes: { original: { w: 100, h: 120 } }, createdAt: n, ...over,
});
/** A repeatable random source. */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
