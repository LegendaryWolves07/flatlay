import { expect, test } from '@playwright/test';
import { box, dialog, drag, middle, newOutfit, onStage, open, piece, tab, tap } from './helpers';

test.beforeEach(({ page }) => open(page));

test('drags, resizes, layers, undoes and saves', async ({ page }) => {
  await newOutfit(page, ['White T-shirt', 'Blue jeans']);
  const jeans = piece(page, 'Blue jeans');
  const before = await box(jeans);
  await drag(page, await middle(jeans).then((m) => ({ x: m.x - before.width * 0.25, y: m.y })), 60, -40);
  const moved = await box(jeans);
  expect(moved.x - before.x).toBeCloseTo(60, 0);
  expect(moved.y - before.y).toBeCloseTo(-40, 0);
  expect(moved.width).toBeCloseTo(before.width, 0);

  await drag(page, await middle(page.locator('[data-handle]')), 25, 40);
  const bigger = await box(jeans);
  expect(bigger.width).toBeGreaterThan(moved.width * 1.08);
  expect(bigger.width / bigger.height).toBeCloseTo(moved.width / moved.height, 1);

  const order = () => page.getByTestId('stage').locator('[data-piece]').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
  expect(await order()).toEqual(['White T-shirt', 'Blue jeans']);
  await tap(page, 'Back');
  expect(await order()).toEqual(['Blue jeans', 'White T-shirt']);
  await tap(page, 'Undo');
  expect(await order()).toEqual(['White T-shirt', 'Blue jeans']);

  await tap(page, 'Save');
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.reload();
  const after = await box(piece(page, 'Blue jeans'));
  expect(after.x).toBeCloseTo(bigger.x, 0);
  expect(after.width).toBeCloseTo(bigger.width, 0);
});

test('keeps unsaved work through a reload, and asks before leaving', async ({ page }) => {
  await newOutfit(page, ['White T-shirt', 'Brown boots']);
  await page.reload();
  await expect(piece(page, 'Brown boots')).toBeVisible();
  await tap(page, 'Back to outfits');
  await tap(dialog(page), 'Keep editing');
  await expect(piece(page, 'Brown boots')).toBeVisible();
  await tap(page, 'Back to outfits');
  await tap(dialog(page), 'Discard changes');
  await expect(page.getByRole('heading', { name: 'No outfits yet' })).toBeVisible();
});

test('renames, duplicates and deletes', async ({ page }) => {
  await newOutfit(page, ['White T-shirt', 'Blue jeans']);
  await tap(page, 'Save');
  await tap(page, 'Back to outfits');
  await tap(page, 'Options for Outfit 1');
  await tap(dialog(page), 'Rename');
  await page.getByLabel('Name', { exact: true }).fill('Friday');
  await tap(dialog(page), 'Rename');
  await tap(page, 'Options for Friday');
  await tap(dialog(page), 'Duplicate');
  await expect(page.getByRole('heading', { name: 'Friday copy' })).toBeVisible();
  await tap(page, 'Options for Friday');
  await tap(dialog(page), 'Delete');
  await tap(dialog(page), 'Delete outfit');
  await expect(page.getByText('Outfit deleted')).toBeVisible();
  await page.reload();
  await expect(page.locator('.board h2')).toHaveText(['Friday copy']);
});

test('swap: locked pieces stay while the rest change', async ({ page }) => {
  await newOutfit(page, ['White T-shirt', 'Blue jeans', 'White trainers']);
  await tap(page, 'Swap');
  await piece(page, 'White T-shirt').click();
  await expect(piece(page, 'White T-shirt, locked')).toBeVisible();
  await tap(page, 'Next alternatives');
  expect(await onStage(page)).toEqual(['sample-tee', 'sample-skirt', 'sample-boots']);
  await tap(page, 'Previous alternatives');
  expect(await onStage(page)).toEqual(['sample-tee', 'sample-jeans', 'sample-sneakers']);

  const jeans = await middle(piece(page, 'Blue jeans'));
  await drag(page, { x: jeans.x - 30, y: jeans.y }, -90, 4);
  expect(await onStage(page)).toEqual(['sample-tee', 'sample-skirt', 'sample-sneakers']);
  await drag(page, await middle(piece(page, 'White T-shirt')), -90, 4);
  expect(await onStage(page)).toEqual(['sample-tee', 'sample-skirt', 'sample-sneakers']);
  await tap(page, 'Shuffle unlocked');
  expect(await onStage(page)).toEqual(['sample-tee', 'sample-jeans', 'sample-boots']);
});

test('shuffle: makes complete outfits, keeps locks, saves', async ({ page }) => {
  await tab(page, 'Shuffle');
  const stage = page.getByTestId('stage');
  await stage.getByRole('button', { name: /boots|trainers/ }).click();
  const kept = await stage.locator('.locked').getAttribute('data-item');
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await tap(page, 'Shuffle');
    const ids = await onStage(page);
    expect(ids).toContain(kept);
    expect(ids.some((x) => /tee|knit/.test(x)) && ids.some((x) => /jeans|skirt/.test(x))).toBe(true);
    expect(ids.some((x) => /jacket|bag/.test(x))).toBe(false);
    seen.add([...ids].sort().join());
  }
  expect(seen.size).toBeGreaterThan(2);
  const last = (await onStage(page)).length;
  await tap(page, 'Save outfit');
  await tap(page, 'Open');
  await expect(page.getByTestId('stage').locator('[data-piece]')).toHaveCount(last);
});

test('buy check: counts yeses, remembers them, and lets answers change', async ({ page }) => {
  await tab(page, 'Buy check');
  await page.getByRole('button', { name: /Green overshirt/ }).click();
  await expect(page.getByText('Outfit 1 of 8')).toBeVisible();
  for (const a of ['Yes', 'No', 'Yes']) await tap(page, a);
  await expect(page.locator('.tally')).toContainText('2yeses3 of 8 outfits checked');
  await page.reload();
  await expect(page.locator('.tally strong')).toHaveText('2');
  await tap(page, 'See all');
  await page.getByRole('button', { name: 'Outfit 2, no' }).click();
  await tap(page, 'Yes');
  await expect(page.locator('.tally strong')).toHaveText('3');
  for (let i = 0; i < 5; i++) await tap(page, 'No');
  await expect(page.locator('.tally')).toContainText('8 of 8 outfits checked');
  await tap(page, 'Back to Buy check');
  await expect(page.getByText('3 yes of 8 checked')).toBeVisible();
});
