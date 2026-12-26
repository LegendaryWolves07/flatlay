import { unzipSync, strFromU8, strToU8, Zip, ZipPassThrough, ZipDeflate } from 'fflate';
import type { Item, Outfit, Snapshot, StoredImage, Verdict } from '../types';
import { CATEGORIES, COLOURS } from './catalog';
import { imageKeysFor } from './images';

/**
 * A backup is one .zip: manifest.json plus every picture. Pictures are already
 * compressed, so they are stored as they are. Each has a SHA-256 so a damaged
 * file is caught before anything on the device is replaced.
 */
export const BACKUP_APP = 'flatlay';
export const BACKUP_VERSION = 1;

interface ManifestImage { key: string; type: string; path: string; bytes: number; sha256: string }
interface Manifest {
  app: string;
  version: number;
  exportedAt: string;
  items: Item[];
  outfits: Outfit[];
  verdicts: Verdict[];
  images: ManifestImage[];
}

export class BackupError extends Error {}

const sha256 = async (data: ArrayBuffer | Uint8Array): Promise<string> => {
  const hash = await crypto.subtle.digest('SHA-256', data as BufferSource);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

export async function createBackup(snap: Snapshot, now = new Date()): Promise<Blob> {
  const parts: Uint8Array[] = [];
  let failed: Error | null = null;
  const zip = new Zip((err, chunk) => { if (err) failed = err; else parts.push(chunk); });

  const images: ManifestImage[] = [];
  for (const [n, img] of snap.images.entries()) {
    images.push({ key: img.key, type: img.type, path: `images/${n}`, bytes: img.data.byteLength, sha256: await sha256(img.data) });
  }
  const manifest: Manifest = {
    app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(),
    items: snap.items, outfits: snap.outfits, verdicts: snap.verdicts, images,
  };
  const head = new ZipDeflate('manifest.json');
  zip.add(head);
  head.push(strToU8(JSON.stringify(manifest)), true);
  for (const [n, img] of snap.images.entries()) {
    const file = new ZipPassThrough(`images/${n}`);
    zip.add(file);
    file.push(new Uint8Array(img.data), true);
  }
  zip.end();
  if (failed) throw failed;
  return new Blob(parts as BlobPart[], { type: 'application/zip' });
}

export const backupFileName = (now = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `flatlay-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.zip`;
};

const NOT_OURS = 'This isn’t a Flatlay backup. Choose a file named like flatlay-backup-2026-01-31.zip.';
const DAMAGED = 'This backup is damaged or incomplete, so nothing was changed. Try another copy of the file.';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isSize = (v: unknown) => isObj(v) && isNum(v.w) && isNum(v.h) && v.w > 0 && v.h > 0;

const validItem = (v: unknown): v is Item =>
  isObj(v) && isStr(v.id) && isStr(v.name) && isNum(v.createdAt) &&
  CATEGORIES.some((c) => c.id === v.category) && COLOURS.some((c) => c.id === v.colour) &&
  (v.status === 'owned' || v.status === 'considering') &&
  (v.variant === 'original' || v.variant === 'cutout') &&
  isObj(v.sizes) && isSize(v.sizes.original) &&
  (v.sizes.cutout === undefined ? v.variant === 'original' : isSize(v.sizes.cutout));

const validOutfit = (v: unknown): v is Outfit =>
  isObj(v) && isStr(v.id) && isStr(v.name) && isNum(v.createdAt) && isNum(v.updatedAt) && Array.isArray(v.pieces) &&
  v.pieces.every((p) => isObj(p) && isStr(p.id) && isStr(p.itemId) && isNum(p.cx) && isNum(p.cy) && isNum(p.w));

const validVerdict = (v: unknown): v is Verdict =>
  isObj(v) && isStr(v.id) && isStr(v.candidateId) && isNum(v.at) && Array.isArray(v.itemIds) && v.itemIds.every(isStr) &&
  (v.value === 'yes' || v.value === 'no');

const unique = (ids: string[]) => new Set(ids).size === ids.length;

/** Read and fully check a backup. Throws BackupError with a message fit to show; never touches stored data. */
export async function readBackup(file: Blob): Promise<Snapshot & { exportedAt: string }> {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  } catch {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    throw new BackupError(head[0] === 0x50 && head[1] === 0x4b ? DAMAGED : NOT_OURS);
  }
  if (!files['manifest.json']) throw new BackupError(NOT_OURS);
  let m: Manifest;
  try { m = JSON.parse(strFromU8(files['manifest.json'])); } catch { throw new BackupError(DAMAGED); }
  if (!isObj(m) || m.app !== BACKUP_APP) throw new BackupError(NOT_OURS);
  if (!isNum(m.version) || m.version > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer version of Flatlay. Reload the app to update it, then import again.');
  }
  const ok =
    Array.isArray(m.items) && m.items.every(validItem) && unique(m.items.map((i) => i.id)) &&
    Array.isArray(m.outfits) && m.outfits.every(validOutfit) && unique(m.outfits.map((o) => o.id)) &&
    Array.isArray(m.verdicts) && m.verdicts.every(validVerdict) &&
    Array.isArray(m.images) && m.images.every((i) => isObj(i) && isStr(i.key) && isStr(i.path) && isStr(i.type) && isStr(i.sha256));
  if (!ok) throw new BackupError(DAMAGED);

  const images: StoredImage[] = [];
  for (const entry of m.images) {
    const bytes = files[entry.path];
    if (!bytes || bytes.byteLength !== entry.bytes || (await sha256(bytes)) !== entry.sha256) throw new BackupError(DAMAGED);
    images.push({ key: entry.key, type: entry.type, data: bytes.slice().buffer as ArrayBuffer });
  }
  const keys = new Set(images.map((i) => i.key));
  if (!m.items.every((i) => imageKeysFor(i).every((k) => keys.has(k)))) throw new BackupError(DAMAGED);
  return { items: m.items, outfits: m.outfits, verdicts: m.verdicts, images, exportedAt: m.exportedAt };
}
