import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { cleanMask, crop, refineMask, resizeBilinear, smooth, visibleBounds } from '../lib/mask';

/**
 * Background removal, off the main thread and entirely on the device.
 * Model: U-2-Net (small), Apache-2.0. It sees a 320x320 copy of the photo and
 * returns how likely each pixel is to belong to the subject.
 */
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };

export interface CutRequest { id: number; modelUrl: string; width: number; height: number; rgba: ArrayBuffer }
export type CutReply =
  | { id: number; ok: true; width: number; height: number; rgba: ArrayBuffer }
  | { id: number; ok: false; reason: 'nothing-found' | 'failed'; detail?: string };

const N = 320;
let session: Promise<ort.InferenceSession> | null = null;

function getSession(url: string) {
  return (session ??= (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`model ${res.status}`);
    return ort.InferenceSession.create(new Uint8Array(await res.arrayBuffer()), { executionProviders: ['wasm'] });
  })().catch((e) => { session = null; throw e; }));
}

/** Shrink by averaging, which keeps thin straps that nearest-pixel sampling would drop. */
function toInput(px: Uint8ClampedArray, w: number, h: number): Float32Array {
  const out = new Float32Array(3 * N * N);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  let max = 1;
  for (let y = 0; y < N; y++) {
    const y0 = Math.floor((y * h) / N), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / N));
    for (let x = 0; x < N; x++) {
      const x0 = Math.floor((x * w) / N), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / N));
      let r = 0, g = 0, b = 0;
      for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const o = (v * w + u) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; }
      const n = (y1 - y0) * (x1 - x0), i = y * N + x;
      out[i] = r / n; out[i + N * N] = g / n; out[i + 2 * N * N] = b / n;
      max = Math.max(max, out[i], out[i + N * N], out[i + 2 * N * N]);
    }
  }
  for (let c = 0; c < 3; c++) for (let i = 0; i < N * N; i++) out[c * N * N + i] = (out[c * N * N + i] / max - mean[c]) / std[c];
  return out;
}

async function cut(req: CutRequest): Promise<CutReply> {
  const { id, width: w, height: h } = req;
  const px = new Uint8ClampedArray(req.rgba);
  const s = await getSession(req.modelUrl);
  const result = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', toInput(px, w, h), [1, 3, N, N]) });
  const raw = result[s.outputNames[0]].data as Float32Array;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N * N; i++) { lo = Math.min(lo, raw[i]); hi = Math.max(hi, raw[i]); }
  if (hi < 0.3) return { id, ok: false, reason: 'nothing-found' };
  const coarse = cleanMask(Float32Array.from({ length: N * N }, (_, i) => (raw[i] - lo) / (hi - lo)), N, N);

  // Sharpen the edge against the photo at a middling size, then scale to full size.
  const k = Math.min(1, 640 / Math.max(w, h));
  const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
  const grey = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (Math.min(h - 1, Math.floor((y + 0.5) / k)) * w + Math.min(w - 1, Math.floor((x + 0.5) / k))) * 4;
    grey[y * W + x] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
  }
  const up = resizeBilinear(coarse, N, N, W, H);
  const refined = refineMask(up, grey, W, H);
  // Trust the edge finder only near the edge; inside and outside stay as the model said.
  for (let i = 0; i < refined.length; i++) if (up[i] > 0.97) refined[i] = 1; else if (up[i] < 0.03) refined[i] = 0;
  const alpha = resizeBilinear(refined, W, H, w, h);
  for (let i = 0; i < w * h; i++) px[i * 4 + 3] = Math.round(smooth(alpha[i], 0.3, 0.8) * 255);

  const box = visibleBounds(px, w, h);
  if (!box || box.w * box.h < w * h * 0.005) return { id, ok: false, reason: 'nothing-found' };
  return { id, ok: true, width: box.w, height: box.h, rgba: crop(px, w, box).buffer as ArrayBuffer };
}

self.onmessage = async (e: MessageEvent<CutRequest>) => {
  let reply: CutReply;
  try { reply = await cut(e.data); } catch (err) { reply = { id: e.data.id, ok: false, reason: 'failed', detail: String(err) }; }
  (self as unknown as Worker).postMessage(reply, reply.ok ? [reply.rgba] : []);
};
