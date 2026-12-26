import { useSyncExternalStore } from 'react';

const read = () => location.hash.replace(/^#\/?/, '') || 'wardrobe';
export const useRoute = (): string[] =>
  useSyncExternalStore((l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); }, read).split('/');

export function go(path: string, replace = false) {
  if (replace) location.replace(`#/${path}`);
  else location.hash = `/${path}`;
}
