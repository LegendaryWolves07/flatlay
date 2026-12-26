import type { Category, Item, Piece } from '../types';
import { replaceItem } from './stage';

export type Rng = () => number;
const pick = <T,>(xs: T[], rng: Rng): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
const of = (items: Item[], c: Category) => items.filter((i) => i.category === c);
const sameSet = (a: Item[], ids: Set<string>) => a.length === ids.size && a.every((i) => ids.has(i.id));

/* ---------- Shuffle ---------- */

const EXTRAS: [Category, number][] = [['layer', 0.5], ['bag', 0.45], ['headwear', 0.25], ['accessory', 0.35]];

/**
 * What must be added before an outfit can be complete. An outfit is complete with a
 * one-piece, or a top and a bottom. Returns alternatives in plain words, or null if fine.
 */
export function missingForOutfit(pool: Item[], locked: Item[] = []): string | null {
  const has = (c: Category) => pool.some((i) => i.category === c) || locked.some((i) => i.category === c);
  if (locked.some((i) => i.category === 'onepiece')) return null;
  const lockedTop = locked.some((i) => i.category === 'top');
  const lockedBottom = locked.some((i) => i.category === 'bottom');
  if (lockedTop || lockedBottom) {
    if (!has('bottom')) return 'a bottom';
    if (!has('top')) return 'a top';
    return null;
  }
  if (has('onepiece') || (has('top') && has('bottom'))) return null;
  if (has('top')) return 'a bottom or a one-piece';
  if (has('bottom')) return 'a top or a one-piece';
  return 'a top and a bottom, or a one-piece';
}

function shuffleOnce(pool: Item[], locked: Item[], rng: Rng): Item[] {
  const out = [...locked];
  const has = (c: Category) => out.some((i) => i.category === c);
  const add = (c: Category) => { const xs = of(pool, c); if (!has(c) && xs.length) out.push(pick(xs, rng)); };

  if (!has('onepiece')) {
    const tops = of(pool, 'top'), bottoms = of(pool, 'bottom'), ones = of(pool, 'onepiece');
    const separates = has('top') || has('bottom') || (tops.length > 0 && bottoms.length > 0);
    const oneWeight = ones.length / (ones.length + Math.max(tops.length, bottoms.length) || 1);
    const useOne = !has('top') && !has('bottom') && ones.length > 0 && (!separates || rng() < oneWeight);
    if (useOne) add('onepiece');
    else { add('top'); add('bottom'); }
  }
  add('shoes');
  for (const [c, chance] of EXTRAS) if (rng() < chance) add(c);
  return out;
}

/** A random complete outfit that keeps every locked item. Null when the wardrobe can't make one. */
export function shuffleOutfit(pool: Item[], locked: Item[], rng: Rng = Math.random, previous: string[] = []): Item[] | null {
  if (missingForOutfit(pool, locked)) return null;
  const prev = new Set(previous);
  let result = shuffleOnce(pool, locked, rng);
  for (let i = 0; i < 20 && sameSet(result, prev); i++) result = shuffleOnce(pool, locked, rng);
  return result;
}

/* ---------- Swap ---------- */

/** Garments that could take this piece's place: same category, not already elsewhere in the outfit. */
export function alternatives(piece: Piece, pieces: Piece[], items: Item[]): Item[] {
  const current = items.find((i) => i.id === piece.itemId);
  if (!current) return [];
  const used = new Set(pieces.filter((p) => p.id !== piece.id).map((p) => p.itemId));
  return items
    .filter((i) => i.category === current.category && !used.has(i.id))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

/** Flick one piece to its next or previous alternative. Locked pieces never change. */
export function flickPiece(pieces: Piece[], id: string, dir: 1 | -1, items: Item[]): Piece[] {
  const piece = pieces.find((p) => p.id === id);
  if (!piece || piece.locked) return pieces;
  const alts = alternatives(piece, pieces, items);
  if (alts.length < 2) return pieces;
  const at = alts.findIndex((i) => i.id === piece.itemId);
  const next = alts[(at + dir + alts.length) % alts.length];
  return pieces.map((p) => (p.id === id ? replaceItem(p, alts[at], next) : p));
}

export const flickUnlocked = (pieces: Piece[], dir: 1 | -1, items: Item[]): Piece[] =>
  pieces.reduce((acc, p) => flickPiece(acc, p.id, dir, items), pieces);

/** Give every unlocked piece a random alternative, avoiding "nothing happened" where possible. */
export function shuffleUnlocked(pieces: Piece[], items: Item[], rng: Rng = Math.random): Piece[] {
  return pieces.reduce((acc, p) => {
    if (p.locked) return acc;
    const current = items.find((i) => i.id === p.itemId);
    const alts = alternatives(p, acc, items).filter((i) => i.id !== p.itemId);
    if (!alts.length) return acc;
    const next = pick(alts, rng);
    return acc.map((q) => (q.id === p.id ? replaceItem(q, current, next) : q));
  }, pieces);
}

export const toggleLock = (pieces: Piece[], id: string): Piece[] =>
  pieces.map((p) => (p.id === id ? { ...p, locked: !p.locked } : p));

/* ---------- Buy check ---------- */

export interface ComboSpace {
  count: number;
  /** The i-th outfit, in an order that varies every piece early instead of exhausting one at a time. */
  at(i: number): Item[];
  /** Whether a set of ids is one of these outfits. */
  has(ids: string[]): boolean;
  missing: string | null;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/**
 * Every complete outfit the candidate makes with owned clothes: a top and a bottom, or a
 * one-piece, plus shoes when any are owned. Computed by index so thousands cost nothing.
 */
export function combosFor(candidate: Item, items: Item[]): ComboSpace {
  const owned = items
    .filter((i) => i.status === 'owned' && i.id !== candidate.id)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const c = candidate.category;
  const tops = c === 'top' ? [candidate] : of(owned, 'top');
  const bottoms = c === 'bottom' ? [candidate] : of(owned, 'bottom');
  const ones = c === 'onepiece' ? [candidate] : c === 'top' || c === 'bottom' ? [] : of(owned, 'onepiece');
  const pairs = c === 'onepiece' ? 0 : tops.length * bottoms.length;
  const bases = pairs + ones.length;
  const shoes = c === 'shoes' ? [candidate] : of(owned, 'shoes');
  const count = bases * Math.max(1, shoes.length);
  const extra = (['layer', 'bag', 'headwear', 'accessory'] as Category[]).includes(c) ? [candidate] : [];

  let stride = Math.max(1, Math.round(count * 0.618));
  while (count > 1 && gcd(stride, count) !== 1) stride++;

  const at = (i: number): Item[] => {
    const j = (i * stride) % count;
    const b = j % bases;
    const base = b < pairs ? [tops[b % tops.length], bottoms[Math.floor(b / tops.length)]] : [ones[b - pairs]];
    return [...base, ...(shoes.length ? [shoes[Math.floor(j / bases)]] : []), ...extra];
  };

  const has = (ids: string[]): boolean => {
    const left = new Set(ids);
    if (left.size !== ids.length) return false;
    const take = (xs: Item[]) => { const hit = xs.find((x) => left.has(x.id)); if (hit) left.delete(hit.id); return !!hit; };
    const base = take(ones) || (take(tops) && take(bottoms));
    return base && (shoes.length === 0 || take(shoes)) && (extra.length === 0 || take(extra)) && left.size === 0;
  };

  let missing: string | null = null;
  if (count === 0) {
    missing =
      c === 'top' ? 'a bottom you own'
      : c === 'bottom' ? 'a top you own'
      : tops.length ? 'a bottom or a one-piece you own'
      : bottoms.length ? 'a top or a one-piece you own'
      : 'a top and a bottom you own, or a one-piece';
  }
  return { count, at, has, missing };
}

export const verdictId = (candidateId: string, itemIds: string[]): string =>
  `${candidateId}:${itemIds.filter((i) => i !== candidateId).sort().join('+')}`;

export function countYes(candidateId: string, space: ComboSpace, verdicts: { candidateId: string; itemIds: string[]; value: string }[]) {
  const mine = verdicts.filter((v) => v.candidateId === candidateId && space.has(v.itemIds));
  return { yes: mine.filter((v) => v.value === 'yes').length, judged: mine.length };
}
