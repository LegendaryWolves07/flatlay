import { useEffect, useState } from 'react';
import type { Outfit } from '../types';
import { getMeta, setMeta } from '../db';

/** Unsaved canvas work, kept on the device so closing the app mid-outfit loses nothing. */
type Drafts = Record<string, Outfit>;
let queue: Promise<unknown> = Promise.resolve();

export const readDrafts = async (): Promise<Drafts> => { await queue; return (await getMeta<Drafts>('draft')) ?? {}; };

const change = (fn: (d: Drafts) => void) =>
  (queue = queue.then(async () => {
    const d = (await getMeta<Drafts>('draft')) ?? {};
    fn(d);
    await setMeta('draft', d);
  }).catch((e) => console.error('Draft not kept', e)));

export const keepDraft = (o: Outfit) => change((d) => { d[o.id] = o; });
export const dropDraft = (id: string) => change((d) => { delete d[id]; });

export function useDrafts(): [Outfit[], () => void] {
  const [drafts, set] = useState<Outfit[]>([]);
  const refresh = () => void readDrafts().then((d) => set(Object.values(d)));
  useEffect(refresh, []);
  return [drafts, refresh];
}
