import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item, Status } from '../types';
import { processPhoto, toStored, type Processed } from '../images/process';
import { newId } from '../lib/id';
import { addItem } from '../store';
import { isPhoneLike, plural } from './bits';
import * as Icon from './icons';
import { ItemForm, type Draft } from './ItemForm';
import { Sheet, confirm, toast } from './overlay';

type Result = Processed | 'unreadable';
const PROBLEMS = {
  'nothing-found': 'No clear item was found, so the original photo is used. A plain background in a different colour helps.',
  failed: 'The background couldn’t be removed this time, so the original photo is used.',
};

export function AddClothes({ onClose }: { onClose: () => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const pick = (list: FileList | null) => { if (list?.length) setFiles([...list]); };

  if (files.length) return <Review files={files} onClose={onClose} />;
  return (
    <Sheet title="Add clothes" onClose={onClose}>
      <div className="stack">
        {isPhoneLike() && <button className="btn row" onClick={() => camera.current!.click()}><Icon.Camera />Take a photo</button>}
        <button className="btn row" onClick={() => library.current!.click()}><Icon.Photos />Choose from photos or files</button>
      </div>
      <p className="fine">Photograph one item at a time, laid flat or hanging, on a plain background. Photos never leave this device.</p>
      <input ref={camera} data-testid="camera" type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files)} />
      <input ref={library} data-testid="library" type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
    </Sheet>
  );
}

function Review({ files, onClose }: { files: File[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<Status>('owned');
  const [saving, setSaving] = useState(false);
  const saved = useRef(0);

  // Work through the photos in order, staying ahead of the person reviewing them.
  useEffect(() => {
    let live = true;
    void (async () => {
      for (const [n, f] of files.entries()) {
        let r: Result;
        try { r = await processPhoto(f); } catch (e) { console.warn('Unreadable photo', e); r = 'unreadable'; }
        if (!live) return;
        setResults((all) => ({ ...all, [n]: r }));
      }
    })();
    return () => { live = false; };
  }, [files]);

  const result = results[at];
  const good = result && result !== 'unreadable' ? result : null;
  useEffect(() => {
    if (good) setDraft({ name: '', category: null, colour: good.colour, status, variant: good.cutout ? 'cutout' : 'original' });
    // Start each photo fresh, but remember the last owned/considering answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [good]);

  const shownBlob = good && draft ? (draft.variant === 'cutout' && good.cutout ? good.cutout : good.original).full : null;
  const url = useMemo(() => (shownBlob ? URL.createObjectURL(shownBlob) : null), [shownBlob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const finish = () => { if (saved.current) toast(`${plural(saved.current, 'item')} added`); onClose(); };
  const next = () => { setDraft(null); if (at + 1 < files.length) setAt(at + 1); else finish(); };
  const close = async () => {
    const left = files.length - at;
    if (await confirm(left > 1 ? `Stop adding? ${left} photos won’t be saved.` : 'Leave without saving this item?', left > 1 ? 'Stop adding' : 'Leave')) finish();
  };

  const save = async () => {
    if (!good || !draft?.category) return;
    setSaving(true);
    const id = newId();
    const item: Item = {
      id, name: draft.name.trim(), category: draft.category, colour: draft.colour, status: draft.status, variant: draft.variant,
      sizes: { original: good.original.size, ...(good.cutout ? { cutout: good.cutout.size } : {}) }, createdAt: Date.now(),
    };
    try {
      await addItem(item, await toStored(id, good));
      void navigator.storage?.persist?.();
      saved.current++;
      setStatus(draft.status);
      next();
    } catch (e) {
      console.error(e);
      toast('Couldn’t save. This device may be out of space.');
    } finally { setSaving(false); }
  };

  const last = at + 1 === files.length;
  return (
    <Sheet tall key={at} title={files.length > 1 ? `Photo ${at + 1} of ${files.length}` : 'New item'} onClose={() => void close()} footer={
      result === 'unreadable'
        ? <button className="btn primary" onClick={next}>{last ? 'Close' : 'Next photo'}</button>
        : <>
            {!last && <button className="btn quiet" onClick={next}>Skip</button>}
            <button className="btn primary" disabled={!draft?.category || saving} onClick={() => void save()}>
              {!draft ? 'Preparing photo' : !draft.category ? 'Choose what it is' : last ? 'Save item' : 'Save and next'}
            </button>
          </>
    }>
      {result === 'unreadable' ? (
        <div className="empty"><h2>This photo can’t be opened</h2><p>{files[at].name} isn’t a picture this browser can read. Try a JPEG or PNG.</p></div>
      ) : draft && good && url ? (
        <ItemForm draft={draft} onChange={setDraft} canCut={!!good.cutout} problem={good.problem && PROBLEMS[good.problem]}
          preview={<img src={url} alt="Preview" className={draft.variant === 'original' && good.cutout ? 'framed' : ''} />} />
      ) : (
        <div className="working" role="status"><div className="stitching" /><p>Removing the background</p></div>
      )}
    </Sheet>
  );
}
