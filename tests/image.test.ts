import { describe, expect, it } from 'vitest';
import { classify, dominantColour } from '../src/lib/colour';
import { cleanMask, crop, resizeBilinear, visibleBounds } from '../src/lib/mask';

const fill = (...runs: [number, number[]][]) => new Uint8ClampedArray(runs.flatMap(([n, px]) => Array.from({ length: n }, () => px).flat()));

describe('colour', () => {
  it.each([
    [[20, 20, 22], 'black'], [[245, 245, 243], 'white'], [[128, 130, 131], 'grey'], [[214, 196, 162], 'beige'],
    [[110, 68, 40], 'brown'], [[190, 30, 35], 'red'], [[230, 120, 40], 'orange'], [[236, 200, 60], 'yellow'],
    [[60, 120, 70], 'green'], [[30, 45, 90], 'blue'], [[110, 70, 150], 'purple'], [[240, 160, 185], 'pink'],
  ] as const)('%j is %s', (rgb, name) => expect(classify(rgb[0], rgb[1], rgb[2])).toBe(name));
  it('ignores what is see-through', () => expect(dominantColour(fill([90, [255, 0, 0, 0]], [10, [30, 60, 160, 255]]))).toBe('blue'));
  it('spots multicoloured pieces', () => {
    const stripes = fill([30, [190, 30, 35, 255]], [30, [30, 60, 160, 255]], [30, [236, 200, 60, 255]]);
    expect(dominantColour(stripes)).toBe('multi');
  });
  it('handles an empty picture', () => expect(dominantColour(fill([5, [0, 0, 0, 0]]))).toBe('multi'));
});

describe('mask', () => {
  const W = 20;
  const square = (inside: number) => Float32Array.from({ length: W * W }, (_, i) => {
    const x = i % W, y = Math.floor(i / W);
    if (x < 3 || y < 3 || x > 16 || y > 16) return 0;
    return x > 7 && x < 12 && y > 7 && y < 12 ? inside : 1;
  });
  it('fills unsure patches inside a garment', () => expect(cleanMask(square(0.3), W, W)[10 * W + 10]).toBe(1));
  it('keeps real openings', () => expect(cleanMask(square(0.01), W, W)[10 * W + 10]).toBeLessThan(0.1));
  it('drops stray specks', () => { const m = square(1); m[0] = 1; const c = cleanMask(m, W, W); expect(c[0]).toBe(0); expect(c[5 * W + 5]).toBe(1); });
  it('survives an empty mask', () => expect(Math.max(...cleanMask(new Float32Array(100), 10, 10))).toBe(0));
  it('resizes without shifting', () => {
    const big = resizeBilinear(Float32Array.from([0, 1, 0, 1]), 2, 2, 4, 4);
    expect([big[0], big[3]]).toEqual([0, 1]);
  });
  it('finds and crops the visible part', () => {
    const px = new Uint8ClampedArray(5 * 4 * 4);
    px.set([1, 2, 3, 255], (1 * 5 + 2) * 4);
    px.set([4, 5, 6, 255], (2 * 5 + 3) * 4);
    const b = visibleBounds(px, 5, 4)!;
    expect(b).toEqual({ x: 2, y: 1, w: 2, h: 2 });
    expect([...crop(px, 5, b)]).toEqual([1, 2, 3, 255, 0, 0, 0, 0, 0, 0, 0, 0, 4, 5, 6, 255]);
    expect(visibleBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});
