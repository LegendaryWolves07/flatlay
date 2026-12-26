import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Item, Outfit, Snapshot, StoredImage, Verdict } from './types';
import { imageKeysFor } from './lib/images';

interface Schema extends DBSchema {
  items: { key: string; value: Item };
  outfits: { key: string; value: Outfit };
  verdicts: { key: string; value: Verdict };
  images: { key: string; value: StoredImage };
  meta: { key: string; value: unknown };
}

const DB_NAME = 'flatlay';
let opening: Promise<IDBPDatabase<Schema>> | null = null;

const db = () =>
  (opening ??= openDB<Schema>(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore('items', { keyPath: 'id' });
      d.createObjectStore('outfits', { keyPath: 'id' });
      d.createObjectStore('verdicts', { keyPath: 'id' });
      d.createObjectStore('images', { keyPath: 'key' });
      d.createObjectStore('meta');
    },
    // iOS can close the database while the app is in the background; reopen on next use.
    terminated() { opening = null; },
  }).catch((e) => { opening = null; throw e; }));

export async function loadAll() {
  const d = await db();
  const [items, outfits, verdicts] = await Promise.all([d.getAll('items'), d.getAll('outfits'), d.getAll('verdicts')]);
  return { items, outfits, verdicts };
}

export const getImage = async (key: string) => (await db()).get('images', key);
export const getMeta = async <T>(key: string) => (await (await db()).get('meta', key)) as T | undefined;
export const setMeta = async (key: string, value: unknown) => { await (await db()).put('meta', value, key); };

export async function putItems(items: Item[], images: StoredImage[] = []) {
  const tx = (await db()).transaction(['items', 'images'], 'readwrite');
  for (const i of items) void tx.objectStore('items').put(i);
  for (const i of images) void tx.objectStore('images').put(i);
  await tx.done;
}

/** Delete garments with their pictures, their places in outfits, and any buy-check answers about them. */
export async function removeItems(gone: Item[], outfits: Outfit[], verdictIds: string[]) {
  const tx = (await db()).transaction(['items', 'images', 'outfits', 'verdicts'], 'readwrite');
  for (const i of gone) {
    void tx.objectStore('items').delete(i.id);
    for (const k of imageKeysFor(i)) void tx.objectStore('images').delete(k);
  }
  for (const o of outfits) void tx.objectStore('outfits').put(o);
  for (const v of verdictIds) void tx.objectStore('verdicts').delete(v);
  await tx.done;
}

export const putOutfit = async (o: Outfit) => { await (await db()).put('outfits', o); };
export const removeOutfit = async (id: string) => { await (await db()).delete('outfits', id); };
export const putVerdict = async (v: Verdict) => { await (await db()).put('verdicts', v); };
export const removeVerdict = async (id: string) => { await (await db()).delete('verdicts', id); };

export async function snapshot(): Promise<Snapshot> {
  const tx = (await db()).transaction(['items', 'outfits', 'verdicts', 'images']);
  const [items, outfits, verdicts, images] = await Promise.all([
    tx.objectStore('items').getAll(), tx.objectStore('outfits').getAll(),
    tx.objectStore('verdicts').getAll(), tx.objectStore('images').getAll(),
  ]);
  return { items, outfits, verdicts, images };
}

/** Swap everything for a backup in one transaction: it either all happens or none of it does. */
export async function replaceAll(s: Snapshot) {
  const tx = (await db()).transaction(['items', 'outfits', 'verdicts', 'images', 'meta'], 'readwrite');
  for (const n of ['items', 'outfits', 'verdicts', 'images'] as const) void tx.objectStore(n).clear();
  void tx.objectStore('meta').delete('draft');
  for (const i of s.items) void tx.objectStore('items').put(i);
  for (const o of s.outfits) void tx.objectStore('outfits').put(o);
  for (const v of s.verdicts) void tx.objectStore('verdicts').put(v);
  for (const i of s.images) void tx.objectStore('images').put(i);
  await tx.done;
}
