import { expect, test, type Page } from '@playwright/test';
import { addPhoto, box, middle, newOutfit, onStage, open, piece, tap, tile } from './helpers';

type Pt = { x: number; y: number };
async function touch(page: Page, paths: Pt[][]) {
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => paths.map((p, id) => ({ ...p[i], id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i < paths[0].length; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const line = (a: Pt, b: Pt, n = 10): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));

test('a finger drag moves the piece and never scrolls the page', async ({ page }) => {
  await open(page);
  await newOutfit(page, ['White T-shirt', 'Brown boots']);
  // Make the page scrollable, so a leak would show.
  await page.addStyleTag({ content: 'body{padding-bottom:1500px}' });
  const boots = piece(page, 'Brown boots');
  const before = await box(boots), from = await middle(boots);
  await touch(page, [line(from, { x: from.x - 40, y: from.y - 220 })]);
  const after = await box(boots);
  expect(after.y - before.y).toBeCloseTo(-220, 0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // Empty canvas doesn't scroll it either.
  const s = await box(page.getByTestId('stage'));
  await touch(page, [line({ x: s.x + 6, y: s.y + s.height - 8 }, { x: s.x + 6, y: s.y + 20 })]);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('pinching resizes the selected piece', async ({ page }) => {
  await open(page);
  await newOutfit(page, ['White T-shirt', 'Brown boots']);
  const boots = piece(page, 'Brown boots');
  const before = await box(boots), c = await middle(boots);
  await touch(page, [line({ x: c.x - 15, y: c.y }, { x: c.x - 30, y: c.y }), line({ x: c.x + 15, y: c.y }, { x: c.x + 30, y: c.y })]);
  expect((await box(boots)).width / before.width).toBeCloseTo(2, 0);
});

test('a finger flick swaps one piece', async ({ page }) => {
  await open(page);
  await newOutfit(page, ['White T-shirt', 'Brown boots']);
  await tap(page, 'Swap');
  const from = await middle(piece(page, 'White T-shirt'));
  await touch(page, [line(from, { x: from.x - 90, y: from.y + 5 })]);
  expect(await onStage(page)).toEqual(['sample-knit', 'sample-boots']);
});

test('works offline, background removal included', async ({ page, context }) => {
  await open(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await addPhoto(page, 'striped-tee.jpg', 'Top', { name: 'Offline tee' });
  await page.reload();
  await expect(tile(page, 'Offline tee').locator('img')).toBeVisible();
  await tile(page, 'Offline tee').click();
  await expect(page.getByRole('button', { name: 'Background removed' })).toHaveAttribute('aria-pressed', 'true');
});
