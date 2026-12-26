import type { Category, Colour, Item, Status } from '../types';

export const CATEGORIES: { id: Category; label: string; one: string }[] = [
  { id: 'top', label: 'Tops', one: 'Top' },
  { id: 'bottom', label: 'Bottoms', one: 'Bottom' },
  { id: 'onepiece', label: 'One-pieces', one: 'One-piece' },
  { id: 'layer', label: 'Jackets and layers', one: 'Jacket or layer' },
  { id: 'shoes', label: 'Shoes', one: 'Shoes' },
  { id: 'bag', label: 'Bags', one: 'Bag' },
  { id: 'headwear', label: 'Headwear', one: 'Headwear' },
  { id: 'accessory', label: 'Accessories', one: 'Accessory' },
];

export const COLOURS: { id: Colour; label: string; css: string }[] = [
  { id: 'black', label: 'Black', css: '#1b1b1c' },
  { id: 'grey', label: 'Grey', css: '#8d9192' },
  { id: 'white', label: 'White', css: '#ffffff' },
  { id: 'beige', label: 'Beige', css: '#d9c7a7' },
  { id: 'brown', label: 'Brown', css: '#75492c' },
  { id: 'red', label: 'Red', css: '#c22f32' },
  { id: 'orange', label: 'Orange', css: '#e27a2c' },
  { id: 'yellow', label: 'Yellow', css: '#ecc63b' },
  { id: 'green', label: 'Green', css: '#4a7f4d' },
  { id: 'blue', label: 'Blue', css: '#33609c' },
  { id: 'purple', label: 'Purple', css: '#77518f' },
  { id: 'pink', label: 'Pink', css: '#e39ab1' },
  { id: 'multi', label: 'Multicolour', css: 'conic-gradient(#c22f32, #ecc63b, #4a7f4d, #33609c, #77518f, #c22f32)' },
];

export const STATUS_LABEL: Record<Status, string> = { owned: 'Owned', considering: 'Considering' };

const categoryRank = new Map(CATEGORIES.map((c, i) => [c.id, i]));
const colourRank = new Map(COLOURS.map((c, i) => [c.id, i]));
export const categoryInfo = (id: Category) => CATEGORIES[categoryRank.get(id)!];
export const colourInfo = (id: Colour) => COLOURS[colourRank.get(id)!];

export type SortKey = 'category' | 'colour' | 'status' | 'newest';
export const SORTS: { id: SortKey; label: string }[] = [
  { id: 'category', label: 'Category' },
  { id: 'colour', label: 'Colour' },
  { id: 'status', label: 'Owned or considering' },
  { id: 'newest', label: 'Newest first' },
];

export interface Filter { status: Status | 'all'; categories: Category[]; colours: Colour[] }
export const NO_FILTER: Filter = { status: 'all', categories: [], colours: [] };

export function filterItems(items: Item[], f: Filter): Item[] {
  return items.filter(
    (i) =>
      (f.status === 'all' || i.status === f.status) &&
      (f.categories.length === 0 || f.categories.includes(i.category)) &&
      (f.colours.length === 0 || f.colours.includes(i.colour)),
  );
}

export function sortItems(items: Item[], key: SortKey): Item[] {
  const cat = (i: Item) => categoryRank.get(i.category)!;
  const col = (i: Item) => colourRank.get(i.colour)!;
  const st = (i: Item) => (i.status === 'owned' ? 0 : 1);
  const newest = (a: Item, b: Item) => b.createdAt - a.createdAt || a.id.localeCompare(b.id);
  const by: Record<SortKey, (a: Item, b: Item) => number> = {
    category: (a, b) => cat(a) - cat(b) || col(a) - col(b) || newest(a, b),
    colour: (a, b) => col(a) - col(b) || cat(a) - cat(b) || newest(a, b),
    status: (a, b) => st(a) - st(b) || cat(a) - cat(b) || newest(a, b),
    newest,
  };
  return [...items].sort(by[key]);
}

/** Sorted items split under headings. "Newest first" has no natural groups, so it gets one unnamed group. */
export function groupItems(items: Item[], key: SortKey): { label: string; items: Item[] }[] {
  const label = (i: Item) =>
    key === 'category' ? categoryInfo(i.category).label
    : key === 'colour' ? colourInfo(i.colour).label
    : key === 'status' ? STATUS_LABEL[i.status]
    : '';
  const groups: { label: string; items: Item[] }[] = [];
  for (const item of sortItems(items, key)) {
    const last = groups.at(-1);
    if (last && last.label === label(item)) last.items.push(item);
    else groups.push({ label: label(item), items: [item] });
  }
  return groups;
}

export const displayName = (i: Item): string =>
  i.name.trim() || `${i.colour === 'multi' ? 'Multicolour' : colourInfo(i.colour).label} ${(i.category === 'layer' ? 'layer' : categoryInfo(i.category).one.toLowerCase())}`;
