import { expect, it } from 'vitest';
import { aspectOf, autoLayout } from '../src/lib/stage';
import { item } from './helpers';

it.each([[100, 60], [100, 100], [50, 100]])('a %ix%i bottom sits just under the top', (w, h) => {
  const top = item('top'), bottom = item('bottom', { sizes: { original: { w, h } } });
  const [b, t] = autoLayout([top, bottom]);
  const gap = b.cy - (b.w * aspectOf(bottom)) / 2 - (t.cy + (t.w * aspectOf(top)) / 2);
  expect(gap).toBeCloseTo(-0.05);
});
