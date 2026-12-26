/** Clean-up for the raw background-removal mask. Everything here works on plain arrays so it can be tested. */

/** Connected regions where `test` holds. Returns a label per pixel (0 = none) and each region's pixels count. */
function regions(w: number, h: number, test: (i: number) => boolean) {
  const label = new Int32Array(w * h);
  const sizes = [0];
  const edge = [false];
  const stack: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (label[s] || !test(s)) continue;
    const id = sizes.length;
    sizes.push(0);
    edge.push(false);
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i - x) / w;
      sizes[id]++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge[id] = true;
      if (x > 0 && !label[i - 1] && test(i - 1)) { label[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && !label[i + 1] && test(i + 1)) { label[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && !label[i - w] && test(i - w)) { label[i - w] = id; stack.push(i - w); }
      if (y < h - 1 && !label[i + w] && test(i + w)) { label[i + w] = id; stack.push(i + w); }
    }
  }
  return { label, sizes, edge };
}

/**
 * Remove stray specks, and fill see-through patches inside a garment. A real opening
 * (a bag handle, a sandal strap) is near zero in the mask; a patch the model was merely
 * unsure about is not, so only the unsure ones are filled.
 */
export function cleanMask(mask: Float32Array, w: number, h: number): Float32Array {
  const out = Float32Array.from(mask);
  const solid = regions(w, h, (i) => out[i] >= 0.35);
  const biggest = Math.max(0, ...solid.sizes);
  for (let i = 0; i < out.length; i++) {
    if (solid.label[i] && solid.sizes[solid.label[i]] < biggest * 0.04) out[i] = 0;
  }
  // Close narrow breaks where the model was unsure, such as pale stripes that reach the edge.
  const near = (src: Float32Array, r: number, want: (v: number) => boolean) => {
    const flag = Float32Array.from(src, (v) => (want(v) ? 1 : 0));
    return boxBlur(flag, w, h, r);
  };
  const grown = near(out, 5, (v) => v >= 0.35).map((v) => (v > 0 ? 1 : 0));
  const closed = near(grown, 5, (v) => v === 0);
  for (let i = 0; i < out.length; i++) if (closed[i] < 1e-6 && out[i] > 0.06) out[i] = 1;

  const gaps = regions(w, h, (i) => out[i] < 0.6);
  const sum = new Float64Array(gaps.sizes.length);
  for (let i = 0; i < out.length; i++) sum[gaps.label[i]] += out[i];
  for (let i = 0; i < out.length; i++) {
    const g = gaps.label[i];
    if (g && !gaps.edge[g] && sum[g] / gaps.sizes[g] > 0.12) out[i] = 1;
  }
  return out;
}

export const smooth = (x: number, lo: number, hi: number): number => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let sum = 0, n = 0;
    const row = y * w;
    for (let x = 0; x < Math.min(r, w); x++) { sum += src[row + x]; n++; }
    for (let x = 0; x < w; x++) {
      if (x + r < w) { sum += src[row + x + r]; n++; }
      if (x - r - 1 >= 0) { sum -= src[row + x - r - 1]; n--; }
      tmp[row + x] = sum / n;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0, n = 0;
    for (let y = 0; y < Math.min(r, h); y++) { sum += tmp[y * w + x]; n++; }
    for (let y = 0; y < h; y++) {
      if (y + r < h) { sum += tmp[(y + r) * w + x]; n++; }
      if (y - r - 1 >= 0) { sum -= tmp[(y - r - 1) * w + x]; n--; }
      out[y * w + x] = sum / n;
    }
  }
  return out;
}

export function resizeBilinear(src: Float32Array, w: number, h: number, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      out[y * W + x] =
        (src[y0 * w + x0] * (1 - tx) + src[y0 * w + x1] * tx) * (1 - ty) +
        (src[y1 * w + x0] * (1 - tx) + src[y1 * w + x1] * tx) * ty;
    }
  }
  return out;
}

/** Guided filter: pull the soft low-resolution mask edge onto the real edge in the photo. */
export function refineMask(mask: Float32Array, grey: Float32Array, w: number, h: number, r = 5, eps = 0.0008): Float32Array {
  const mul = (a: Float32Array, b: Float32Array) => a.map((x, i) => x * b[i]);
  const mI = boxBlur(grey, w, h, r), mP = boxBlur(mask, w, h, r);
  const cIP = boxBlur(mul(grey, mask), w, h, r), cII = boxBlur(mul(grey, grey), w, h, r);
  const a = new Float32Array(mask.length), b = new Float32Array(mask.length);
  for (let i = 0; i < a.length; i++) {
    a[i] = (cIP[i] - mI[i] * mP[i]) / (cII[i] - mI[i] * mI[i] + eps);
    b[i] = mP[i] - a[i] * mI[i];
  }
  const mA = boxBlur(a, w, h, r), mB = boxBlur(b, w, h, r);
  return grey.map((g, i) => Math.min(1, Math.max(0, mA[i] * g + mB[i])));
}

export interface Bounds { x: number; y: number; w: number; h: number }

/** The smallest box holding every visible pixel, or null when nothing is visible. */
export function visibleBounds(rgba: Uint8ClampedArray, w: number, h: number, min = 24): Bounds | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rgba[(y * w + x) * 4 + 3] < min) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function crop(rgba: Uint8ClampedArray, w: number, b: Bounds): Uint8ClampedArray {
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  for (let y = 0; y < b.h; y++) {
    const from = ((y + b.y) * w + b.x) * 4;
    out.set(rgba.subarray(from, from + b.w * 4), y * b.w * 4);
  }
  return out;
}

export function transparentShare(rgba: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 128) n++;
  return n / (rgba.length / 4);
}
