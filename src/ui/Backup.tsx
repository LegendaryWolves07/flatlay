import { useEffect, useRef, useState } from 'react';
import { snapshot } from '../db';
import { BackupError, backupFileName, createBackup, readBackup } from '../lib/backup';
import { replaceEverything, useStore } from '../store';
import { isIOS, isInstalled, plural } from './bits';
import * as Icon from './icons';
import { confirm, toast } from './overlay';
import { removeSamples } from './Wardrobe';

const megabytes = (n: number) => (n < 100_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);
const count = (items: number, outfits: number) => `${plural(items, 'item')} and ${plural(outfits, 'outfit')}`;

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function BackupPage() {
  const { items, outfits } = useStore();
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const samples = items.filter((i) => i.sample).length;

  useEffect(() => { void navigator.storage?.estimate?.().then((e) => setUsed(e.usage ?? null)); }, [items]);
  // A prepared file goes stale as soon as anything changes.
  useEffect(() => setFile(null), [items, outfits]);

  const prepare = async () => {
    setBusy('export');
    setError(null);
    try {
      const f = new File([await createBackup(await snapshot())], backupFileName(), { type: 'application/zip' });
      // On iPhone the share sheet must open straight from a tap, so there it is a second step.
      if (isIOS()) setFile(f);
      else { download(f); toast(`Exported ${f.name}`); }
    } catch (e) {
      console.error(e);
      setError('The backup couldn’t be made. Close other apps or tabs to free up memory, then try again.');
    } finally { setBusy(null); }
  };

  const share = async (f: File) => {
    try {
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
      else download(f);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') download(f);
    }
  };

  const restore = async (f: File) => {
    setBusy('import');
    setError(null);
    try {
      const b = await readBackup(f);
      const when = new Date(b.exportedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const ok = await confirm('Replace everything on this device?', 'Replace everything', (
        <>
          <p>The backup from {when} has {count(b.items.length, b.outfits.length)}.</p>
          <p>It will replace the {count(items.length, outfits.length)} here now. This can’t be undone.</p>
        </>
      ));
      if (!ok) return;
      await replaceEverything(b);
      toast(`Imported ${count(b.items.length, b.outfits.length)}`);
    } catch (e) {
      console.error(e);
      setError(e instanceof BackupError ? e.message : 'The backup couldn’t be imported, so nothing was changed. This device may be out of space.');
    } finally { setBusy(null); }
  };

  return (
    <div className="page backup">
      <header className="page-head"><h1>Backup</h1></header>
      <section>
        <h2>Export</h2>
        <p>Save your clothes, photos, outfits and buy-check answers as one file. Keep it somewhere safe, or use it to move to another device.</p>
        {file
          ? <button className="btn primary" onClick={() => void share(file)}><Icon.Backup />Save the file ({megabytes(file.size)})</button>
          : <button className="btn primary" disabled={!!busy} onClick={() => void prepare()}><Icon.Backup />{busy === 'export' ? 'Preparing' : 'Export backup'}</button>}
        {file && <p className="fine">Your backup is ready. Choose Save to Files in the next menu.</p>}
      </section>
      <section>
        <h2>Import</h2>
        <p>Open a backup file. It replaces what’s on this device, and you’ll be asked to confirm first.</p>
        <button className="btn" disabled={!!busy} onClick={() => input.current!.click()}>{busy === 'import' ? 'Checking file' : 'Choose a backup file'}</button>
        <input ref={input} data-testid="import" type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restore(f); }} />
      </section>
      {error && <p className="problem" role="alert">{error}</p>}
      {samples > 0 && (
        <section>
          <h2>Samples</h2>
          <p>{plural(samples, 'sample item')} came with the app.</p>
          <button className="btn" onClick={() => void removeSamples(items)}>Remove samples</button>
        </section>
      )}
      {!isInstalled() && (
        <section>
          <h2>Install</h2>
          <p>{isIOS() ? 'In Safari’s menu, tap Share, then Add to Home Screen (it may be under View More). Do this before adding clothes, because the installed app keeps its own wardrobe.' : 'On a Mac, choose File, then Add to Dock in Safari, or Install in Chrome’s address bar.'}</p>
        </section>
      )}
      <p className="fine">Everything is stored on this device{used ? `, using ${megabytes(used)}` : ''}. Nothing is uploaded. Deleting the app deletes your wardrobe, so export a backup first.</p>
    </div>
  );
}
