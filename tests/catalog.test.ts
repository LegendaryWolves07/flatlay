import { describe, expect, it } from 'vitest';
import { NO_FILTER, displayName, filterItems, groupItems, sortItems } from '../src/lib/catalog';
import { item } from './helpers';

const wardrobe = [
  item('shoes', { colour: 'white' }), item('top', { colour: 'red', status: 'considering' }),
  item('top', { colour: 'black' }), item('bottom', { colour: 'red' }),
];
const [shoes, redTop, blackTop, redBottom] = wardrobe;

describe('sorting', () => {
  it('sorts by category, then colour', () => expect(sortItems(wardrobe, 'category')).toEqual([blackTop, redTop, redBottom, shoes]));
  it('sorts by colour, then category', () => expect(sortItems(wardrobe, 'colour')).toEqual([blackTop, shoes, redTop, redBottom]));
  it('puts owned before considering', () => expect(sortItems(wardrobe, 'status').at(-1)).toBe(redTop));
  it('sorts newest first', () => expect(sortItems(wardrobe, 'newest')[0]).toBe(redBottom));
  it('leaves the original list alone', () => { const before = [...wardrobe]; sortItems(wardrobe, 'colour'); expect(wardrobe).toEqual(before); });
  it('groups under headings', () => {
    expect(groupItems(wardrobe, 'category').map((g) => [g.label, g.items.length])).toEqual([['Tops', 2], ['Bottoms', 1], ['Shoes', 1]]);
    expect(groupItems(wardrobe, 'status').map((g) => g.label)).toEqual(['Owned', 'Considering']);
    expect(groupItems([], 'colour')).toEqual([]);
  });
});

describe('filtering', () => {
  it('returns everything with no filter', () => expect(filterItems(wardrobe, NO_FILTER)).toHaveLength(4));
  it('combines status, category and colour', () => {
    expect(filterItems(wardrobe, { status: 'considering', categories: [], colours: [] })).toEqual([redTop]);
    expect(filterItems(wardrobe, { status: 'all', categories: ['top', 'bottom'], colours: ['red'] })).toEqual([redTop, redBottom]);
    expect(filterItems(wardrobe, { status: 'owned', categories: ['top'], colours: ['red'] })).toEqual([]);
  });
});

it('describes unnamed items', () => {
  expect(displayName(redTop)).toBe('Red top');
  expect(displayName({ ...redTop, name: ' Band tee ' })).toBe('Band tee');
});
