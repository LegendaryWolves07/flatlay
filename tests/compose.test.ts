import { describe, expect, it } from 'vitest';
import {
  alternatives, combosFor, countYes, flickPiece, flickUnlocked, missingForOutfit, shuffleOutfit, shuffleUnlocked, toggleLock, verdictId,
} from '../src/lib/compose';
import { autoLayout } from '../src/lib/stage';
import type { Item } from '../src/types';
import { item, seeded } from './helpers';

const cats = (xs: Item[]) => xs.map((i) => i.category);
const tops = [item('top'), item('top'), item('top')];
const bottoms = [item('bottom'), item('bottom')];
const dress = item('onepiece');
const shoes = [item('shoes'), item('shoes')];
const bag = item('bag');
const all = [...tops, ...bottoms, dress, ...shoes, bag];

describe('shuffle', () => {
  it('always makes a complete outfit with at most one of each kind', () => {
    const rng = seeded(1);
    for (let i = 0; i < 500; i++) {
      const c = cats(shuffleOutfit(all, [], rng)!);
      expect(c.includes('onepiece') !== (c.includes('top') && c.includes('bottom'))).toBe(true);
      expect(c).toContain('shoes');
      expect(new Set(c).size).toBe(c.length);
    }
  });
  it('reaches every garment', () => {
    const rng = seeded(2), seen = new Set<string>();
    for (let i = 0; i < 500; i++) shuffleOutfit(all, [], rng)!.forEach((x) => seen.add(x.id));
    expect(seen.size).toBe(all.length);
  });
  it('keeps locked pieces, even ones outside the pool', () => {
    const rng = seeded(3), considering = item('top', { status: 'considering' });
    for (let i = 0; i < 200; i++) {
      const o = shuffleOutfit(all, [considering, bag], rng)!;
      expect(o).toContain(considering);
      expect(o).toContain(bag);
      expect(cats(o)).not.toContain('onepiece');
      expect(cats(o).filter((c) => c === 'top')).toHaveLength(1);
    }
  });
  it('adds no top or bottom to a locked one-piece', () => {
    const rng = seeded(4);
    for (let i = 0; i < 100; i++) expect(cats(shuffleOutfit(all, [dress], rng)!)).not.toContain('top');
  });
  it('avoids repeating the outfit on screen, but copes when only one exists', () => {
    const rng = seeded(5), pool = [tops[0], tops[1], bottoms[0]];
    let prev = shuffleOutfit(pool, [], rng)!;
    for (let i = 0; i < 50; i++) {
      const next = shuffleOutfit(pool, [], rng, prev.map((x) => x.id))!;
      expect(next.map((x) => x.id)).not.toEqual(prev.map((x) => x.id));
      prev = next;
    }
    expect(shuffleOutfit([tops[0], bottoms[0]], [], rng, [tops[0].id, bottoms[0].id])).toHaveLength(2);
  });
  it('says what is missing instead of making half an outfit', () => {
    expect(shuffleOutfit([], [])).toBeNull();
    expect(missingForOutfit([])).toBe('a top and a bottom, or a one-piece');
    expect(missingForOutfit([tops[0], ...shoes])).toBe('a bottom or a one-piece');
    expect(missingForOutfit([dress], [tops[0]])).toBe('a bottom');
    expect(missingForOutfit([dress])).toBeNull();
  });
});

describe('swap', () => {
  const pieces = autoLayout([tops[0], bottoms[0], shoes[0]]);
  const top = pieces.find((p) => p.itemId === tops[0].id)!;
  const itemAt = (ps: typeof pieces, id: string) => ps.find((p) => p.id === id)!.itemId;

  it('offers only the same category, without garments already in the outfit', () => {
    expect(alternatives(top, pieces, all)).toEqual(tops);
    const two = autoLayout([tops[0], tops[1]]);
    expect(alternatives(two[0], two, all)).toEqual([tops[0], tops[2]]);
  });
  it('flicks forward and back, wrapping round', () => {
    let ps = flickPiece(pieces, top.id, 1, all);
    expect(itemAt(ps, top.id)).toBe(tops[1].id);
    ps = flickPiece(flickPiece(ps, top.id, 1, all), top.id, 1, all);
    expect(itemAt(ps, top.id)).toBe(tops[0].id);
    expect(itemAt(flickPiece(pieces, top.id, -1, all), top.id)).toBe(tops[2].id);
  });
  it('keeps place and overall size', () => {
    const tall = item('top', { sizes: { original: { w: 50, h: 200 } } });
    const p = flickPiece(pieces, top.id, 1, [tops[0], tall]).find((q) => q.id === top.id)!;
    expect([p.cx, p.cy]).toEqual([top.cx, top.cy]);
    expect(p.w * p.w * 4).toBeCloseTo(top.w * top.w * 1.2);
  });
  it('never changes a locked piece', () => {
    const locked = toggleLock(pieces, top.id);
    expect(flickPiece(locked, top.id, 1, all)).toBe(locked);
    for (const after of [flickUnlocked(locked, 1, all), shuffleUnlocked(locked, all, seeded(6))]) {
      expect(itemAt(after, top.id)).toBe(tops[0].id);
      expect(after.filter((p, i) => p.itemId !== locked[i].itemId)).toHaveLength(2);
    }
  });
  it('stays put when there is nothing to swap to', () => expect(flickUnlocked(pieces, 1, [tops[0], bottoms[0], shoes[0]])).toEqual(pieces));
});

describe('buy check', () => {
  const candidate = item('top', { status: 'considering' });
  const otherCandidate = item('bottom', { status: 'considering' });
  const items = [...all, candidate, otherCandidate];
  const list = (s: ReturnType<typeof combosFor>) => Array.from({ length: s.count }, (_, i) => s.at(i));

  it('lists every outfit exactly once, using only owned clothes', () => {
    const s = combosFor(candidate, items);
    expect(s.count).toBe(2 * 2);
    const outfits = list(s);
    expect(new Set(outfits.map((o) => o.map((i) => i.id).sort().join())).size).toBe(4);
    for (const o of outfits) {
      expect(o).toContain(candidate);
      expect(o.every((i) => i === candidate || i.status === 'owned')).toBe(true);
      expect(s.has(o.map((i) => i.id))).toBe(true);
    }
  });
  it.each([
    ['bottom', 3 * 2], ['onepiece', 2], ['shoes', 3 * 2 + 1], ['layer', (3 * 2 + 1) * 2], ['accessory', (3 * 2 + 1) * 2],
  ] as const)('counts outfits for %s', (category, count) => {
    const c = item(category, { status: 'considering' });
    const s = combosFor(c, [...items, c]);
    expect(s.count).toBe(count);
    expect(new Set(list(s).map((o) => verdictId(c.id, o.map((i) => i.id)))).size).toBe(count);
  });
  it('does without shoes when none are owned', () => {
    const s = combosFor(candidate, [candidate, ...bottoms]);
    expect(list(s).map((o) => o.length)).toEqual([2, 2]);
  });
  it('explains when nothing can be made', () => {
    const s = combosFor(candidate, [candidate, otherCandidate, ...shoes]);
    expect(s.count).toBe(0);
    expect(s.missing).toBe('a bottom you own');
    expect(s.has([candidate.id, otherCandidate.id, shoes[0].id])).toBe(false);
  });
  it('copes with a big wardrobe', () => {
    const big = Array.from({ length: 150 }, (_, i) => item((['top', 'bottom', 'shoes'] as const)[i % 3]));
    const c = item('layer', { status: 'considering' });
    const s = combosFor(c, big);
    expect(s.count).toBe(125000);
    const early = new Set(Array.from({ length: 200 }, (_, i) => s.at(i)).flat().map((i) => i.id));
    expect(early.size).toBeGreaterThan(100);
  });
  it('totals the yeses that still apply', () => {
    const s = combosFor(candidate, items);
    const v = list(s).map((o, i) => ({ candidateId: candidate.id, itemIds: o.map((x) => x.id), value: i < 3 ? 'yes' : 'no' }));
    expect(countYes(candidate.id, s, v)).toEqual({ yes: 3, judged: 4 });
    const fewer = combosFor(candidate, items.filter((i) => i !== bottoms[0]));
    expect(countYes(candidate.id, fewer, v).judged).toBe(2);
    expect(countYes('someone-else', s, v).yes).toBe(0);
  });
  it('identifies an outfit whatever order it is listed in', () => expect(verdictId('a', ['a', 'c', 'b'])).toBe(verdictId('a', ['b', 'a', 'c'])));
});
