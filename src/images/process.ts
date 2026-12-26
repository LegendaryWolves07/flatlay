import type { Colour, Size, StoredImage, Variant } from '../types';
import { dominantColour } from '../lib/colour';
import { crop, transparentShare, visibleBounds } from '../lib/mask';
import { imageKey } from '../lib/images';
import type { CutReply, CutRequest } from './worker';

const MAX_SIDE = 1200;
const THUMB_SIDE = 420;

export interface Picture { size: Size; full: Blob; thumb: Blob }
export interface Processed {
  original: Picture;
  cutout?: Picture;
  colour: Colour;
  /** Why there is no cutout, when there isn't one. */
  problem?: 'nothing-found' | 'failed';
}

/* ---------- worker ---------- */

let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, (r: CutReply) => void>();

function removeBackground(img: ImageData): Promise<CutReply> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<CutReply>) => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); };
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      for (const [id, done] of waiting) done({ id, ok: false, reason: 'failed' });
      waiting.clear();
    };
  }
  const id = nextId++;
  const rgba = img.data.slice().buffer as ArrayBuffer;
  const modelUrl = new URL('models/u2netp.onnx', document.baseURI).href;
  return new Promise((done) => {
    waiting.set(id, done);
    worker!.postMessage({ id, modelUrl, width: img.width, height: img.height, rgba } satisfies CutRequest, [rgba]);
  });
}

/* ---------- canvas helpers ---------- */

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return { c, ctx: c.getContext('2d', { willReadFrequently: true })! };
}

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not save the picture'))), type, quality));

function scaled(src: HTMLCanvasElement, side: number): HTMLCanvasElement {
  let cur = src;
  const k = Math.min(1, side / Math.max(src.width, src.height));
  if (k === 1) return src;
  const W = src.width * k, H = src.height * k;
  // Halving in steps avoids jagged edges on a large reduction.
  while (cur.width * 0.5 > W) {
    const { c, ctx } = makeCanvas(cur.width / 2, cur.height / 2);
    ctx.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
  }
  const { c, ctx } = makeCanvas(W, H);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, 0, 0, c.width, c.height);
  return c;
}

async function picture(c: HTMLCanvasElement, type: 'image/png' | 'image/jpeg'): Promise<Picture> {
  return { size: { w: c.width, h: c.height }, full: await toBlob(c, type, 0.86), thumb: await toBlob(scaled(c, THUMB_SIDE), type, 0.82) };
}

const loadOnce = (url: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth ? ok(img) : no(new Error('Empty picture')));
    img.onerror = () => no(new Error('Not a readable picture'));
    img.src = url;
  });

/** Uses the load event because Safari's img.decode() sometimes fails on good pictures. */
export async function decode(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await loadOnce(url).catch(() => loadOnce(url));
  } finally {
    // The picture stays usable after the address is released.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

function draw(img: HTMLImageElement): HTMLCanvasElement {
  const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const { c, ctx } = makeCanvas(img.naturalWidth * k, img.naturalHeight * k);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function fromPixels(rgba: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const { c, ctx } = makeCanvas(w, h);
  ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c;
}

/* ---------- the pipeline ---------- */

/** Turn a chosen file into everything the wardrobe stores. Throws if the file isn't a readable picture. */
export async function processPhoto(file: Blob): Promise<Processed> {
  const canvas = draw(await decode(file));
  const { width: w, height: h } = canvas;
  const data = canvas.getContext('2d')!.getImageData(0, 0, w, h);

  // Already cut out, for example a subject lifted in the Photos app.
  if (transparentShare(data.data) > 0.03) {
    const box = visibleBounds(data.data, w, h);
    if (box) {
      const px = crop(data.data, w, box);
      const pic = await picture(fromPixels(px, box.w, box.h), 'image/png');
      return { original: pic, colour: dominantColour(px) };
    }
  }

  const original = await picture(canvas, 'image/jpeg');
  const reply = await removeBackground(data);
  if (!reply.ok) return { original, colour: dominantColour(data.data), problem: reply.reason };
  const px = new Uint8ClampedArray(reply.rgba);
  return { original, cutout: await picture(fromPixels(px, reply.width, reply.height), 'image/png'), colour: dominantColour(px) };
}

export async function toStored(id: string, pics: { original: Picture; cutout?: Picture }): Promise<StoredImage[]> {
  const out: StoredImage[] = [];
  for (const variant of ['original', 'cutout'] as Variant[]) {
    const p = pics[variant];
    if (!p) continue;
    for (const size of ['full', 'thumb'] as const) {
      out.push({ key: imageKey(id, variant, size), type: p[size].type, data: await p[size].arrayBuffer() });
    }
  }
  return out;
}

/** Draw a built-in sample. */
export async function processSvg(svg: string): Promise<Picture> {
  return picture(draw(await decode(new Blob([svg], { type: 'image/svg+xml' }))), 'image/png');
}
