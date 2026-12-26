import type { Category, Item, Piece, Size } from '../types';
import { newId } from './id';

export const STAGE_H = 4 / 3;
export const MIN_W = 0.06;
export const MAX_SIDE = 1.6;

export const sizeOf = (i: Item): Size => (i.variant === 'cutout' && i.sizes.cutout) || i.sizes.original;
export const aspectOf = (i: Item): number => { const s = sizeOf(i); return s.h / s.w; };

/** Keep the centre on the canvas so a piece can hang over the edge but never get lost. */
export function clampPiece(p: Piece, aspect: number): Piece {
  const maxW = Math.min(MAX_SIDE, MAX_SIDE / aspect);
  return {
    ...p,
    cx: Math.min(1, Math.max(0, p.cx)),
    cy: Math.min(STAGE_H, Math.max(0, p.cy)),
    w: Math.min(maxW, Math.max(MIN_W, p.w)),
  };
}

export type LayerMove = 'forward' | 'back' | 'front' | 'bottom';

export function moveLayer(pieces: Piece[], id: string, move: LayerMove): Piece[] {
  const from = pieces.findIndex((p) => p.id === id);
  if (from < 0) return pieces;
  const last = pieces.length - 1;
  const to = { forward: Math.min(last, from + 1), back: Math.max(0, from - 1), front: last, bottom: 0 }[move];
  if (to === from) return pieces;
  const next = [...pieces];
  const [p] = next.splice(from, 1);
  next.splice(to, 0, p);
  return next;
}

interface Box { cx: number; cy: number; w: number; h: number; z: number }

/** Where each kind of garment goes when the app lays an outfit out. */
const BOXES: Record<Category, Box> = {
  layer: { cx: 0.7, cy: 0.42, w: 0.54, h: 0.62, z: 0 },
  bottom: { cx: 0.36, cy: 0.9, w: 0.5, h: 0.76, z: 1 },
  onepiece: { cx: 0.36, cy: 0.66, w: 0.6, h: 1.12, z: 2 },
  top: { cx: 0.36, cy: 0.36, w: 0.56, h: 0.5, z: 3 },
  bag: { cx: 0.8, cy: 0.83, w: 0.3, h: 0.3, z: 4 },
  shoes: { cx: 0.77, cy: 1.14, w: 0.34, h: 0.28, z: 5 },
  headwear: { cx: 0.82, cy: 0.14, w: 0.26, h: 0.2, z: 6 },
  accessory: { cx: 0.11, cy: 0.72, w: 0.18, h: 0.3, z: 7 },
};

export function placeItem(item: Item, already = 0): Piece {
  const b = BOXES[item.category];
  const a = aspectOf(item);
  return clampPiece(
    { id: newId(), itemId: item.id, cx: b.cx + already * 0.06, cy: b.cy + already * 0.06, w: Math.min(b.w, b.h / a) },
    a,
  );
}

/** Lay a set of garments out from scratch. */
export function autoLayout(items: Item[]): Piece[] {
  const seen = new Map<Category, number>();
  const pieces = [...items]
    .sort((a, b) => BOXES[a.category].z - BOXES[b.category].z)
    .map((item) => {
      const n = seen.get(item.category) ?? 0;
      seen.set(item.category, n + 1);
      return placeItem(item, n);
    });
  if (seen.get('top') === 1 && seen.get('bottom') === 1) joinAtWaist(pieces, items);
  return pieces;
}

/** Let the top just overlap the bottom, whatever their lengths, and centre the pair. */
function joinAtWaist(pieces: Piece[], items: Item[]) {
  const find = (c: Category) => {
    const item = items.find((i) => i.category === c)!;
    const piece = pieces.find((p) => p.itemId === item.id)!;
    return { piece, h: piece.w * aspectOf(item) };
  };
  const top = find('top'), bottom = find('bottom');
  const overlap = Math.min(0.05, top.h * 0.2);
  const start = Math.max(0, (STAGE_H - (top.h + bottom.h - overlap)) / 2);
  top.piece.cy = start + top.h / 2;
  bottom.piece.cy = start + top.h - overlap + bottom.h / 2;
}

/** Put a different garment in a piece's place, keeping its position and overall size. */
export function replaceItem(piece: Piece, from: Item | undefined, to: Item): Piece {
  const a = aspectOf(to);
  const oldArea = piece.w * piece.w * (from ? aspectOf(from) : a);
  return clampPiece({ ...piece, itemId: to.id, w: Math.sqrt(oldArea / a) }, a);
}
