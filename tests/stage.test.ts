import { describe, expect, it } from 'vitest';
import { MIN_W, STAGE_H, aspectOf, autoLayout, clampPiece, moveLayer } from '../src/lib/stage';
import { CATEGORIES } from '../src/lib/catalog';
import { item } from './helpers';

const p = (id: string) => ({ id, itemId: id, cx: 0.5, cy: 0.5, w: 0.3 });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).join('');

describe('layers', () => {
  const abc = [p('a'), p('b'), p('c')];
  it('moves one step or all the way', () => {
    expect(ids(moveLayer(abc, 'a', 'forward'))).toBe('bac');
    expect(ids(moveLayer(abc, 'c', 'back'))).toBe('acb');
    expect(ids(moveLayer(abc, 'a', 'front'))).toBe('bca');
    expect(ids(moveLayer(abc, 'c', 'bottom'))).toBe('cab');
  });
  it('does nothing at the ends or for unknown pieces', () => {
    expect(moveLayer(abc, 'c', 'forward')).toBe(abc);
    expect(moveLayer(abc, 'a', 'back')).toBe(abc);
    expect(moveLayer(abc, 'z', 'front')).toBe(abc);
  });
});

it('keeps pieces reachable and a sensible size', () => {
  expect(clampPiece({ ...p('a'), cx: -4, cy: 9, w: 0 }, 1)).toMatchObject({ cx: 0, cy: STAGE_H, w: MIN_W });
  expect(clampPiece({ ...p('a'), w: 50 }, 4).w).toBe(0.4);
});

it('lays out one of everything inside the canvas', () => {
  for (const [w, h] of [[100, 40], [100, 100], [40, 100]]) {
    const items = CATEGORIES.map((c) => item(c.id, { sizes: { original: { w, h } } }));
    const pieces = autoLayout(items);
    expect(pieces).toHaveLength(8);
    for (const q of pieces) {
      const half = (q.w * aspectOf(items.find((i) => i.id === q.itemId)!)) / 2;
      expect(q.cx - q.w / 2).toBeGreaterThanOrEqual(0);
      expect(q.cx + q.w / 2).toBeLessThanOrEqual(1);
      expect(q.cy - half).toBeGreaterThanOrEqual(0);
      expect(q.cy + half).toBeLessThanOrEqual(STAGE_H);
    }
  }
});
