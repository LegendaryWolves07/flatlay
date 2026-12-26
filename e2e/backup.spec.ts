import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { addPhoto, dialog, newOutfit, open, tab, tap, tile } from './helpers';

const stored = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('flatlay'); r.onsuccess = () => ok(r.result); r.onerror = no; });
  const all = (s: string) => new Promise<any[]>((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
  const hash = async (b: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].join();
  const out = { items: await all('items'), outfits: await all('outfits'), verdicts: await all('verdicts'), images: await Promise.all((await all('images')).map(async (i) => [i.key, i.type, await hash(i.data)])) };
  db.close();
  return JSON.stringify(out);
});

test('exports everything and brings it back exactly', async ({ page }, info) => {
  await open(page);
  await addPhoto(page, 'striped-tee.jpg', 'Top', { name: 'Stripes' });
  await newOutfit(page, ['Stripes', 'Blue jeans']);
  await tap(page, 'Save');
  await tap(page, 'Back to outfits');
  await tab(page, 'Buy check');
  await page.getByRole('button', { name: /Rust tote/ }).click();
  await tap(page, 'Yes');
  await tap(page, 'Back to Buy check');
  const before = await stored(page);

  await tab(page, 'Backup');
  const file = info.outputPath('backup.zip');
  let name: string;
  if (info.project.name === 'iphone') {
    // The share sheet belongs to iOS, so stand in for it and keep what it was given.
    await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async (d) => { (window as any).shared = d!.files![0]; }; });
    await tap(page, 'Export backup');
    await tap(page, /^Save the file/);
    const shared = await page.evaluate(async () => {
      const f = (window as any).shared as File;
      const url = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(f); });
      return { name: f.name, data: url.split(',')[1] };
    });
    name = shared.name;
    writeFileSync(file, Buffer.from(shared.data, 'base64'));
  } else {
    const downloading = page.waitForEvent('download');
    await tap(page, 'Export backup');
    const d = await downloading;
    name = d.suggestedFilename();
    await d.saveAs(file);
  }
  expect(name).toMatch(/^flatlay-backup-\d{4}-\d\d-\d\d\.zip$/);

  await tab(page, 'Wardrobe');
  await tap(page, 'Remove samples');
  await tap(dialog(page), 'Remove samples');
  await expect(tile(page, 'Blue jeans')).toHaveCount(0);
  const changed = await stored(page);
  expect(changed).not.toBe(before);

  await tab(page, 'Backup');
  await page.getByTestId('import').setInputFiles(file);
  await expect(dialog(page)).toContainText('9 items and 1 outfit');
  await tap(dialog(page), 'Cancel');
  expect(await stored(page)).toBe(changed);

  await page.getByTestId('import').setInputFiles(file);
  await tap(dialog(page), 'Replace everything');
  await expect(page.getByText('Imported 9 items and 1 outfit')).toBeVisible();
  expect(await stored(page)).toBe(before);
  await page.reload();
  await tab(page, 'Wardrobe');
  await expect(tile(page, 'Stripes').locator('img')).toBeVisible();
});

test('refuses a file that is not a backup', async ({ page }) => {
  await open(page);
  await tab(page, 'Backup');
  await page.getByTestId('import').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('hello there') });
  await expect(page.getByRole('alert')).toContainText('isn’t a Flatlay backup');
  await tab(page, 'Wardrobe');
  await expect(tile(page, 'Blue jeans')).toBeVisible();
});
