import { expect, type Locator, type Page } from '@playwright/test';

export const photo = (name: string) => `e2e/fixtures/${name}`;

export async function open(page: Page) {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Blue jeans' })).toBeVisible();
}
export const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
export const tile = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('button', { name });
export const dialog = (page: Page) => page.getByRole('dialog').last();
export const tap = (scope: Page | Locator, name: string | RegExp) => scope.getByRole('button', { name, exact: typeof name === 'string' }).click();

export async function addPhoto(page: Page, file: string, kind: string, opts: { considering?: boolean; name?: string } = {}) {
  await tap(page, 'Add clothes');
  await page.getByTestId('library').setInputFiles(photo(file));
  await expect(page.getByAltText('Preview')).toBeVisible({ timeout: 25_000 });
  await tap(dialog(page), kind);
  if (opts.considering) await tap(dialog(page), 'Considering it');
  if (opts.name) await dialog(page).getByLabel('Name (optional)').fill(opts.name);
  await tap(dialog(page), 'Save item');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export async function newOutfit(page: Page, names: string[]) {
  await tab(page, 'Outfits');
  await tap(page, 'New outfit');
  await tap(page, 'Add clothes');
  for (const n of names) await dialog(page).getByRole('button', { name: n }).click();
  await tap(dialog(page), /^Done/);
}

export const piece = (page: Page, name: string) => page.getByTestId('stage').getByRole('button', { name });
export const box = async (l: Locator) => (await l.boundingBox())!;
export const middle = async (l: Locator) => { const b = await box(l); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

export async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(from.x + (dx * i) / 6, from.y + (dy * i) / 6);
  await page.mouse.up();
}

/** Garment ids on the swap canvas, in layer order. */
export const onStage = (page: Page) => page.getByTestId('stage').locator('[data-item]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.item!));
