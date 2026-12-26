import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { addPhoto, dialog, open, photo, tab, tap, tile } from './helpers';

test.beforeEach(({ page }) => open(page));

test('adds a photo with its background removed, and keeps it after a reload', async ({ page }) => {
  await addPhoto(page, 'striped-tee.jpg', 'Top', { name: 'Stripes' });
  await page.reload();
  const pic = tile(page, 'Stripes').locator('img');
  await expect(pic).toBeVisible();
  const corner = await pic.evaluate(async (img: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d')!;
    x.drawImage(img, 0, 0);
    return { corner: x.getImageData(2, c.height - 3, 1, 1).data[3], middle: x.getImageData(c.width / 2, c.height / 2, 1, 1).data[3] };
  });
  expect(corner.corner).toBeLessThan(20);
  expect(corner.middle).toBeGreaterThan(240);
});

test('switches between the original and the cutout, edits and deletes', async ({ page }) => {
  await addPhoto(page, 'striped-tee.jpg', 'Top', { name: 'Stripes' });
  await tile(page, 'Stripes').click();
  await tap(dialog(page), 'Original photo');
  await tap(dialog(page), 'Bag');
  await tap(dialog(page), 'Considering it');
  await tap(dialog(page), 'Purple');
  await dialog(page).getByLabel('Name (optional)').fill('Renamed');
  await tap(dialog(page), 'Save changes');
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible();
  await page.reload();
  await expect(tile(page, 'Renamed, considering').locator('img.framed')).toBeVisible();
  await tile(page, 'Renamed').click();
  await expect(dialog(page).getByRole('button', { name: 'Purple' })).toHaveAttribute('aria-pressed', 'true');
  await tap(dialog(page), 'Delete');
  await tap(dialog(page), 'Delete item');
  await expect(tile(page, 'Renamed')).toHaveCount(0);
  await page.reload();
  await expect(tile(page, 'Blue jeans')).toBeVisible();
  await expect(tile(page, 'Renamed')).toHaveCount(0);
});

test('takes several photos at once and copes with a broken one', async ({ page }) => {
  await tap(page, 'Add clothes');
  await page.getByTestId('library').setInputFiles([
    { name: 'a.jpg', mimeType: 'image/jpeg', buffer: readFileSync(photo('striped-tee.jpg')) },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') },
    { name: 'b.jpg', mimeType: 'image/jpeg', buffer: readFileSync(photo('jacket.jpg')) },
  ]);
  await tap(dialog(page), 'Top');
  await tap(dialog(page), 'Save and next');
  await expect(dialog(page).getByText('This photo can’t be opened')).toBeVisible();
  await tap(dialog(page), 'Next photo');
  await tap(dialog(page), 'Jacket or layer');
  await tap(dialog(page), 'Save item');
  await expect(page.getByText('2 items added')).toBeVisible();
});

test('filters and sorts', async ({ page }) => {
  await tap(page, 'Considering');
  await expect(page.locator('main .tile')).toHaveCount(2);
  await tap(page, 'All');
  await tap(page, 'Sort and filter');
  await tap(dialog(page), 'Tops');
  await tap(dialog(page), 'White');
  await tap(dialog(page), 'Show 1 item');
  await expect(page.locator('main .tile')).toHaveCount(1);
  await tap(page, 'Stop filtering by Tops');
  await expect(page.locator('main .tile')).toHaveCount(2);
  await tap(page, 'Stop filtering by White');
  for (const [sort, first] of [['Colour', 'Black'], ['Owned or considering', 'Owned']]) {
    await tap(page, 'Sort and filter');
    await tap(dialog(page), sort);
    await tap(dialog(page), /^Show/);
    await expect(page.locator('main h2').first()).toHaveText(first);
  }
});

test('removes the samples and guides from empty', async ({ page }) => {
  await tap(page, 'Remove samples');
  await tap(dialog(page), 'Remove samples');
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
  for (const [t, h] of [['Outfits', 'No outfits yet'], ['Shuffle', 'Not enough clothes yet'], ['Buy check', 'Nothing to check']]) {
    await tab(page, t);
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  }
});

test('never talks to any other address', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  await page.reload();
  await addPhoto(page, 'jacket.jpg', 'Jacket or layer');
  expect(outside).toEqual([]);
  const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => 'allowed', () => 'blocked'));
  expect(blocked).toBe('blocked');
});
