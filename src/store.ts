import { useSyncExternalStore } from 'react';
import type { Item, Outfit, Snapshot, StoredImage, Verdict } from './types';
import * as db from './db';
import { forgetImages } from './images/urls';
import { newId } from './lib/id';

export interface State { items: Item[]; outfits: Outfit[]; verdicts: Verdict[] }

let state: State = { items: [], outfits: [], verdicts: [] };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

export const getState = () => state;
export const useStore = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

const upsert = <T extends { id: string }>(xs: T[], x: T): T[] =>
  xs.some((y) => y.id === x.id) ? xs.map((y) => (y.id === x.id ? x : y)) : [...xs, x];

export async function load() { set(await db.loadAll()); }

/* Every action writes to the device first, then updates the screen, so the screen never shows something unsaved. */

export async function addItem(item: Item, images: StoredImage[]) {
  await db.putItems([item], images);
  set({ items: upsert(state.items, item) });
}

export async function addSamples(items: Item[], images: StoredImage[]) {
  await db.putItems(items, images);
  set({ items: [...state.items.filter((i) => !items.some((s) => s.id === i.id)), ...items] });
}

export async function updateItem(item: Item) {
  await db.putItems([item]);
  set({ items: upsert(state.items, item) });
}

export const outfitsUsing = (ids: Set<string>, outfits = state.outfits) =>
  outfits.filter((o) => o.pieces.some((p) => ids.has(p.itemId)));

export async function deleteItems(gone: Item[]) {
  const ids = new Set(gone.map((i) => i.id));
  const changed = outfitsUsing(ids).map((o) => ({ ...o, pieces: o.pieces.filter((p) => !ids.has(p.itemId)), updatedAt: Date.now() }));
  const dead = state.verdicts.filter((v) => ids.has(v.candidateId) || v.itemIds.some((i) => ids.has(i)));
  await db.removeItems(gone, changed, dead.map((v) => v.id));
  forgetImages([...ids]);
  set({
    items: state.items.filter((i) => !ids.has(i.id)),
    outfits: changed.reduce(upsert, state.outfits),
    verdicts: state.verdicts.filter((v) => !dead.includes(v)),
  });
}

export async function saveOutfit(o: Outfit) {
  await db.putOutfit(o);
  set({ outfits: upsert(state.outfits, o) });
}

/** "Name copy", then "Name copy 2", and so on. */
export function copyName(name: string, taken: string[]): string {
  const base = `${name.replace(/ copy( \d+)?$/, '')} copy`;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export function nextOutfitName(outfits = state.outfits): string {
  const used = outfits.map((o) => Number(/^Outfit (\d+)$/.exec(o.name)?.[1] ?? 0));
  return `Outfit ${Math.max(0, ...used) + 1}`;
}

export async function duplicateOutfit(o: Outfit): Promise<Outfit> {
  const now = Date.now();
  const copy: Outfit = {
    ...o, id: newId(), name: copyName(o.name, state.outfits.map((x) => x.name)),
    pieces: o.pieces.map((p) => ({ ...p, id: newId() })), createdAt: now, updatedAt: now,
  };
  await saveOutfit(copy);
  return copy;
}

export async function deleteOutfit(id: string) {
  await db.removeOutfit(id);
  set({ outfits: state.outfits.filter((o) => o.id !== id) });
}

export async function setVerdict(v: Verdict) {
  await db.putVerdict(v);
  set({ verdicts: upsert(state.verdicts, v) });
}

export async function clearVerdict(id: string) {
  await db.removeVerdict(id);
  set({ verdicts: state.verdicts.filter((v) => v.id !== id) });
}

export async function replaceEverything(s: Snapshot) {
  await db.replaceAll(s);
  await db.setMeta('seeded', true);
  forgetImages();
  await load();
}
