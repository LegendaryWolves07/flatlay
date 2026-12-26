import { useEffect, useState } from 'react';
import { getImage } from '../db';

/** Object URLs for stored pictures, made once and shared. */
const urls = new Map<string, Promise<string | null>>();
const ready = new Map<string, string>();

export function imageUrl(key: string): Promise<string | null> {
  let p = urls.get(key);
  if (!p) {
    p = getImage(key)
      .then((img) => {
        if (!img) return null;
        const url = URL.createObjectURL(new Blob([img.data], { type: img.type }));
        if (urls.get(key) === p) ready.set(key, url);
        return url;
      })
      .catch(() => { urls.delete(key); return null; });
    urls.set(key, p);
  }
  return p;
}

/** Drop pictures of the given garments, or all of them. */
export function forgetImages(ids?: string[]) {
  for (const key of [...urls.keys()]) {
    if (ids && !ids.some((id) => key.startsWith(`${id}/`))) continue;
    const url = ready.get(key);
    if (url) URL.revokeObjectURL(url);
    urls.delete(key);
    ready.delete(key);
  }
}

export function useImageUrl(key: string): string | null {
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    void imageUrl(key).then((url) => { if (live) setLoaded({ key, url }); });
    return () => { live = false; };
  }, [key]);
  return ready.get(key) ?? (loaded?.key === key ? loaded.url : null);
}
