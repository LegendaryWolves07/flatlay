import type { Item, Variant } from '../types';

export type ImageSize = 'full' | 'thumb';
export const imageKey = (id: string, variant: Variant, size: ImageSize): string => `${id}/${variant}/${size}`;
export const shownKey = (i: Item, size: ImageSize): string => imageKey(i.id, i.variant, size);

export const imageKeysFor = (i: Item): string[] =>
  (i.sizes.cutout ? (['original', 'cutout'] as const) : (['original'] as const)).flatMap((v) => [
    imageKey(i.id, v, 'full'),
    imageKey(i.id, v, 'thumb'),
  ]);
