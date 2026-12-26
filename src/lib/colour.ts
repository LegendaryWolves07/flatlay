import type { Colour } from '../types';

/** Name the colour family of one pixel. */
export function classify(r: number, g: number, b: number): Exclude<Colour, 'multi'> {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const v = max / 255, s = max ? d / max : 0;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  if (v < 0.17 || (v < 0.27 && s < 0.3)) return 'black';
  const warm = h >= 12 && h < 65;
  if (s < 0.1 || (s < 0.16 && !warm)) return v > 0.71 ? 'white' : v < 0.27 ? 'black' : 'grey';
  if (warm && s < 0.42 && v > 0.62) return s < 0.13 && v > 0.8 ? 'white' : 'beige';
  if (h >= 10 && h < 48 && v < 0.62) return s < 0.16 ? 'grey' : 'brown';
  if (h < 12 || h >= 345) return s < 0.5 && v > 0.7 ? 'pink' : 'red';
  if (h < 40) return 'orange';
  if (h < 66) return v < 0.5 ? 'green' : 'yellow';
  if (h < 170) return 'green';
  if (h < 255) return 'blue';
  if (h < 300) return 'purple';
  return v > 0.6 || h > 325 ? 'pink' : 'purple';
}

/** The main colour of a picture, ignoring transparent pixels. */
export function dominantColour(rgba: Uint8ClampedArray, maxSamples = 12000): Colour {
  const n = rgba.length / 4;
  const step = Math.max(1, Math.floor(n / maxSamples));
  const tally = new Map<Exclude<Colour, 'multi'>, number>();
  let total = 0;
  for (let i = 0; i < n; i += step) {
    const o = i * 4;
    if (rgba[o + 3] < 200) continue;
    const c = classify(rgba[o], rgba[o + 1], rgba[o + 2]);
    tally.set(c, (tally.get(c) ?? 0) + 1);
    total++;
  }
  if (!total) return 'multi';
  const ranked = [...tally].map(([c, k]) => [c, k / total] as const).sort((a, b) => b[1] - a[1]);
  // Several colours sharing the garment, none in charge.
  if (ranked[0][1] < 0.42 && ranked.filter(([, share]) => share > 0.12).length >= 3) return 'multi';
  return ranked[0][0];
}
