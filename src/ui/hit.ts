import type { Item, Piece } from '../types';
import { aspectOf } from '../lib/stage';
import { shownKey } from '../lib/images';
import { imageUrl } from '../images/urls';

/** Small see-through maps, so a tap on the empty corner of one garment reaches the one beneath. */
const N = 48;
const maps = new Map<string, Uint8ClampedArray | 'loading'>();

function solidAt(item: Item, u: number, v: number): boolean {
  const key = shownKey(item, 'thumb');
  const map = maps.get(key);
  if (map && map !== 'loading') return map[(Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N))) * 4 + 3] > 40;
  if (!map) void loadHitMap(item);
  return true;
}

export async function loadHitMap(item: Item) {
  const key = shownKey(item, 'thumb');
  if (maps.has(key)) return;
  maps.set(key, 'loading');
  const url = await imageUrl(key);
  if (!url) { maps.delete(key); return; }
  const img = await new Promise<HTMLImageElement | null>((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = url;
  });
  if (!img) { maps.delete(key); return; }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, N, N);
  maps.set(key, ctx.getImageData(0, 0, N, N).data);
}

export function hitTest(pieces: Piece[], byId: Map<string, Item>, at: { x: number; y: number }, selected: string | null): Piece | null {
  let boxed: Piece | null = null;
  for (const p of [...pieces].reverse()) {
    const item = byId.get(p.itemId);
    if (!item) continue;
    const h = p.w * aspectOf(item);
    const u = (at.x - p.cx) / p.w + 0.5, v = (at.y - p.cy) / h + 0.5;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    if (solidAt(item, u, v)) return p;
    // A near miss still counts, favouring the piece already in hand.
    if (!boxed || p.id === selected) boxed = p;
  }
  return boxed;
}
