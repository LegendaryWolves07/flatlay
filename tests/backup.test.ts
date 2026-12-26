import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { BackupError, backupFileName, createBackup, readBackup } from '../src/lib/backup';
import { imageKeysFor } from '../src/lib/images';
import { autoLayout } from '../src/lib/stage';
import * as db from '../src/db';
import * as store from '../src/store';
import type { Item, Snapshot } from '../src/types';
import { item } from './helpers';

const picturesOf = (i: Item) =>
  imageKeysFor(i).map((key, n) => ({ key, type: 'image/png', data: Uint8Array.from({ length: 3000 }, (_, k) => (k * 7 + n * 31 + key.length) % 256).buffer }));

function sample(): Snapshot {
  const top = item('top', { name: 'Été “tee” 👕', variant: 'cutout', sizes: { original: { w: 10, h: 20 }, cutout: { w: 8, h: 15 } } });
  const bottom = item('bottom');
  const coat = item('layer', { status: 'considering' });
  const items = [top, bottom, coat];
  const ids = [top.id, bottom.id, coat.id];
  return {
    items,
    outfits: [{ id: 'o1', name: 'Friday', pieces: autoLayout(items).map((p, i) => ({ ...p, locked: i === 0 })), createdAt: 1, updatedAt: 2 }],
    verdicts: [{ id: 'v1', candidateId: coat.id, itemIds: ids, value: 'yes', at: 3 }],
    images: items.flatMap(picturesOf),
  };
}

/** Rebuild a backup with its contents changed. */
async function tamper(blob: Blob, change: (files: Record<string, Uint8Array>, manifest: any) => void) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  change(files, manifest);
  if (files['manifest.json']) files['manifest.json'] = strToU8(JSON.stringify(manifest));
  return new Blob([zipSync(files) as BlobPart]);
}

const contents = (s: Snapshot) => ({
  ...s,
  items: [...s.items].sort((a, b) => a.id.localeCompare(b.id)),
  images: s.images.map((i) => [i.key, i.type, [...new Uint8Array(i.data)].join()]).sort(),
});

beforeEach(async () => { await store.replaceEverything({ items: [], outfits: [], verdicts: [], images: [] }); });

describe('backup file', () => {
  it('brings back everything, pictures included, byte for byte', async () => {
    const s = sample();
    const { exportedAt, ...back } = await readBackup(await createBackup(s, new Date('2026-05-01T10:00:00Z')));
    expect(contents(back)).toEqual(contents(s));
    expect(exportedAt).toBe('2026-05-01T10:00:00.000Z');
  });
  it('works when empty', async () => {
    expect((await readBackup(await createBackup({ items: [], outfits: [], verdicts: [], images: [] }))).items).toEqual([]);
  });
  it('is named by date', () => expect(backupFileName(new Date(2026, 0, 5))).toBe('flatlay-backup-2026-01-05.zip'));

  it.each<[string, (f: Record<string, Uint8Array>, m: any) => void]>([
    ['a missing picture', (f) => { delete f['images/2']; }],
    ['an altered picture', (f) => { f['images/1'] = f['images/1'].map((b, i) => (i === 9 ? b ^ 1 : b)); }],
    ['an item with no picture listed', (_f, m) => { m.images.pop(); }],
    ['an unknown category', (_f, m) => { m.items[0].category = 'hovercraft'; }],
    ['a cutout that was never saved', (_f, m) => { m.items[1].variant = 'cutout'; }],
    ['a broken outfit', (_f, m) => { m.outfits[0].pieces[0].cx = null; }],
    ['repeated items', (_f, m) => { m.items.push(m.items[0]); }],
  ])('rejects %s', async (_name, change) => {
    await expect(readBackup(await tamper(await createBackup(sample()), change))).rejects.toThrow(/damaged/);
  });
  it('rejects a file cut short', async () => {
    const b = await createBackup(sample());
    await expect(readBackup(b.slice(0, b.size - 400))).rejects.toThrow(/damaged/);
  });
  it('rejects files from elsewhere', async () => {
    await expect(readBackup(new Blob(['hello']))).rejects.toThrow(/isn’t a Flatlay backup/);
    await expect(readBackup(new Blob([zipSync({ 'a.txt': strToU8('hi') }) as BlobPart]))).rejects.toThrow(BackupError);
    await expect(readBackup(await tamper(await createBackup(sample()), (_f, m) => { m.app = 'other'; }))).rejects.toThrow(/isn’t a Flatlay/);
  });
  it('asks for an update when the backup is newer', async () => {
    await expect(readBackup(await tamper(await createBackup(sample()), (_f, m) => { m.version = 99; }))).rejects.toThrow(/newer version/);
  });
});

describe('stored data', () => {
  it('replaces what was there, with nothing left behind', async () => {
    const old = item('bag');
    await store.addItem(old, picturesOf(old));
    const s = sample();
    await store.replaceEverything(await readBackup(await createBackup(s)));
    expect(contents(await db.snapshot())).toEqual(contents(s));
    expect(store.getState().items.map((i) => i.id)).not.toContain(old.id);
  });
  it('survives a full export and import round trip through the database', async () => {
    await store.replaceEverything(sample());
    const before = await db.snapshot();
    const file = await createBackup(before);
    await store.deleteItems(store.getState().items);
    await store.deleteOutfit('o1');
    expect((await db.snapshot()).images).toEqual([]);
    await store.replaceEverything(await readBackup(file));
    expect(contents(await db.snapshot())).toEqual(contents(before));
  });
  it('deleting an item clears its pictures, outfit places and answers', async () => {
    const s = sample();
    await store.replaceEverything(s);
    await store.deleteItems([s.items[1]]);
    const after = await db.snapshot();
    expect(after.items).toHaveLength(2);
    expect(after.outfits[0].pieces).toHaveLength(2);
    expect(after.verdicts).toEqual([]);
    expect(after.images.some((i) => i.key.startsWith(`${s.items[1].id}/`))).toBe(false);
  });
  it('duplicates an outfit without linking the two', async () => {
    await store.replaceEverything(sample());
    const copy = await store.duplicateOutfit(store.getState().outfits[0]);
    expect(copy.name).toBe('Friday copy');
    await store.saveOutfit({ ...copy, pieces: [] });
    await store.load();
    expect(store.getState().outfits.find((o) => o.id === 'o1')!.pieces).toHaveLength(3);
  });
  it('names outfits and copies without clashes', () => {
    expect(store.copyName('Friday', [])).toBe('Friday copy');
    expect(store.copyName('Friday copy', ['Friday copy'])).toBe('Friday copy 2');
    expect(store.nextOutfitName([{ name: 'Outfit 4' }, { name: 'Friday' }] as any)).toBe('Outfit 5');
    expect(store.nextOutfitName([])).toBe('Outfit 1');
  });
});
