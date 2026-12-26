import { useEffect, useMemo, useState } from 'react';
import type { Outfit, Piece } from '../types';
import { flickPiece, flickUnlocked, alternatives, shuffleUnlocked, toggleLock } from '../lib/compose';
import { displayName, groupItems } from '../lib/catalog';
import { aspectOf, clampPiece, moveLayer, placeItem } from '../lib/stage';
import { getState, nextOutfitName, saveOutfit, useStore } from '../store';
import { ItemTile, Segments, plural } from './bits';
import { dropDraft, keepDraft, readDrafts } from './drafts';
import { loadHitMap } from './hit';
import * as Icon from './icons';
import { Sheet, ask, promptName, toast } from './overlay';
import { go } from './router';
import { ArrangeStage, SwapStage, useById } from './Stage';

export function Editor({ id }: { id: string }) {
  const [start, setStart] = useState<{ outfit: Outfit; dirty: boolean } | null>(null);
  useEffect(() => {
    void readDrafts().then((drafts) => {
      const saved = getState().outfits.find((o) => o.id === id);
      const now = Date.now();
      setStart({ outfit: drafts[id] ?? saved ?? { id, name: nextOutfitName(), pieces: [], createdAt: now, updatedAt: now }, dirty: !!drafts[id] });
    });
  }, [id]);
  return start && <Canvas first={start.outfit} startDirty={start.dirty} />;
}

function Canvas({ first, startDirty }: { first: Outfit; startDirty: boolean }) {
  const { items } = useStore();
  const byId = useById(items);
  const [name, setName] = useState(first.name);
  const [pieces, setPieces] = useState(() => first.pieces.filter((p) => byId.has(p.itemId)));
  const [past, setPast] = useState<Piece[][]>([]);
  const [dirty, setDirty] = useState(startDirty);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<'arrange' | 'swap'>('arrange');
  const [picking, setPicking] = useState(false);

  useEffect(() => { for (const p of pieces) { const i = byId.get(p.itemId); if (i) void loadHitMap(i); } }, [pieces, byId]);

  const outfit = (over: Partial<Outfit> = {}): Outfit => ({ ...first, name, pieces, ...over });
  const change = (next: Piece[]) => {
    if (next === pieces) return;
    setPast([...past.slice(-49), pieces]);
    setPieces(next);
    setDirty(true);
    void keepDraft(outfit({ pieces: next }));
  };
  const undo = () => {
    const prev = past.at(-1);
    if (!prev) return;
    setPast(past.slice(0, -1));
    setPieces(prev);
    setDirty(true);
    if (!prev.some((p) => p.id === selected)) setSelected(null);
    void keepDraft(outfit({ pieces: prev }));
  };
  const rename = async () => {
    const n = await promptName('Rename outfit', name);
    if (!n || n === name) return;
    setName(n);
    setDirty(true);
    void keepDraft(outfit({ name: n }));
  };
  const save = async () => {
    try {
      await saveOutfit(outfit({ updatedAt: Date.now() }));
      await dropDraft(first.id);
      setDirty(false);
      toast('Outfit saved');
      return true;
    } catch (e) {
      console.error(e);
      toast('Couldn’t save. This device may be out of space.');
      return false;
    }
  };
  const leave = async () => {
    if (dirty && pieces.length + first.pieces.length > 0) {
      const a = await ask('Save this outfit?', [{ label: 'Save outfit', value: 'save' }, { label: 'Discard changes', value: 'discard', danger: true }, { label: 'Keep editing', value: 'stay', quiet: true }]);
      if (a === 'save') { if (!(await save())) return; }
      else if (a !== 'discard') return;
    }
    await dropDraft(first.id);
    go('outfits');
  };

  const sel = pieces.find((p) => p.id === selected);
  const selItem = sel && byId.get(sel.itemId);
  const resize = (k: number) => sel && selItem && change(pieces.map((p) => (p.id === sel.id ? clampPiece({ ...p, w: p.w * k }, aspectOf(selItem)) : p)));
  const nudge = (dx: number, dy: number) => sel && selItem && change(pieces.map((p) => (p.id === sel.id ? clampPiece({ ...p, cx: p.cx + dx, cy: p.cy + dy }, aspectOf(selItem)) : p)));
  const remove = () => { if (sel) { change(pieces.filter((p) => p.id !== sel.id)); setSelected(null); } };

  // Keyboard, for the Mac.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).tagName === 'INPUT') return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); void save(); return; }
      if (mode !== 'arrange' || !sel || e.metaKey || e.ctrlKey) return;
      const step = e.shiftKey ? 0.05 : 0.01;
      const acts: Record<string, () => void> = {
        ArrowLeft: () => nudge(-step, 0), ArrowRight: () => nudge(step, 0), ArrowUp: () => nudge(0, -step), ArrowDown: () => nudge(0, step),
        Backspace: remove, Delete: remove, Escape: () => setSelected(null), '+': () => resize(1.08), '=': () => resize(1.08), '-': () => resize(1 / 1.08),
        ']': () => change(moveLayer(pieces, sel.id, 'forward')), '[': () => change(moveLayer(pieces, sel.id, 'back')),
      };
      if (acts[e.key]) { e.preventDefault(); acts[e.key](); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const add = (itemId: string) => {
    const inUse = pieces.find((p) => p.itemId === itemId);
    if (inUse) { change(pieces.filter((p) => p.id !== inUse.id)); return; }
    const item = byId.get(itemId)!;
    const piece = placeItem(item, pieces.filter((p) => byId.get(p.itemId)?.category === item.category).length);
    change([...pieces, piece]);
    setSelected(piece.id);
  };

  const swappable = pieces.some((p) => !p.locked && alternatives(p, pieces, items).length > 1);
  const at = pieces.findIndex((p) => p.id === selected);

  return (
    <div className="editor">
      <header className="editor-head">
        <button className="icon-btn" onClick={() => void leave()} aria-label="Back to outfits"><Icon.Back /></button>
        <button className="title-btn" onClick={() => void rename()} aria-label={`${name}, rename`}>{name}</button>
        <button className="icon-btn" onClick={undo} disabled={!past.length} aria-label="Undo"><Icon.Undo /></button>
        <button className="btn primary small" onClick={() => void save()} disabled={!dirty || !pieces.length}>{dirty || !pieces.length ? 'Save' : 'Saved'}</button>
      </header>

      <div className="stage-wrap">
        {mode === 'arrange' ? (
          <ArrangeStage pieces={pieces} byId={byId} selected={selected} onSelect={setSelected} onChange={change}>
            {pieces.length === 0 && <div className="stage-empty"><p>Lay out your first piece. Then drag to move it, and pinch or pull its corner to resize.</p></div>}
          </ArrangeStage>
        ) : (
          <SwapStage pieces={pieces} byId={byId} onLock={(p) => change(toggleLock(pieces, p))} onFlick={(p, d) => change(flickPiece(pieces, p, d, items))} onFlickAll={(d) => change(flickUnlocked(pieces, d, items))} />
        )}
      </div>

      <div className="panel">
        <Segments label="Mode" value={mode} onChange={(m) => { setMode(m); setSelected(null); }} options={[{ id: 'arrange', label: 'Arrange' }, { id: 'swap', label: 'Swap' }]} />
        {mode === 'arrange' ? (
          <>
            <div className="tools" role="group" aria-label="Selected piece">
              <button disabled={!sel || at === pieces.length - 1} onClick={() => sel && change(moveLayer(pieces, sel.id, 'forward'))}><Icon.Forward />Forward</button>
              <button disabled={!sel || at === 0} onClick={() => sel && change(moveLayer(pieces, sel.id, 'back'))}><Icon.Backward />Back</button>
              <button disabled={!sel} onClick={() => resize(1 / 1.12)}><Icon.Smaller />Smaller</button>
              <button disabled={!sel} onClick={() => resize(1.12)}><Icon.Bigger />Bigger</button>
              <button disabled={!sel} onClick={remove}><Icon.Trash />Remove</button>
            </div>
            <button className="btn primary" onClick={() => setPicking(true)}><Icon.Plus />Add clothes</button>
          </>
        ) : (
          <>
            <p className="hint">{!pieces.length ? 'Add some clothes in Arrange first.' : swappable ? 'Tap a piece to lock it. Flick one sideways to change it, or change every unlocked piece below.' : pieces.every((p) => p.locked) ? 'Everything is locked. Tap a piece to unlock it.' : 'There’s nothing to swap in. Add more clothes of the same kind to your wardrobe.'}</p>
            <div className="swap-row">
              <button className="btn" disabled={!swappable} aria-label="Previous alternatives" onClick={() => change(flickUnlocked(pieces, -1, items))}><Icon.Back /></button>
              <button className="btn" disabled={!swappable} onClick={() => change(shuffleUnlocked(pieces, items))}><Icon.Shuffle />Shuffle unlocked</button>
              <button className="btn" disabled={!swappable} aria-label="Next alternatives" onClick={() => change(flickUnlocked(pieces, 1, items))}><Icon.Next /></button>
            </div>
          </>
        )}
      </div>

      {picking && <Picker chosen={pieces.map((p) => p.itemId)} onToggle={add} onClose={() => setPicking(false)} />}
      <p className="sr" role="status">{selItem ? `${displayName(selItem)} selected` : ''}</p>
    </div>
  );
}

function Picker({ chosen, onToggle, onClose }: { chosen: string[]; onToggle: (id: string) => void; onClose: () => void }) {
  const { items } = useStore();
  const groups = useMemo(() => groupItems(items, 'category'), [items]);
  return (
    <Sheet tall title="Add to outfit" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>{chosen.length ? `Done, ${plural(chosen.length, 'piece')}` : 'Done'}</button>}>
      {groups.length === 0 && <div className="empty"><h2>Your wardrobe is empty</h2><p>Add clothes there first, then lay them out here.</p></div>}
      {groups.map((g) => (
        <section key={g.label} className="group">
          <h3>{g.label}</h3>
          <div className="tiles">
            {g.items.map((i) => <ItemTile key={i.id} item={i} pressed={chosen.includes(i.id)} onClick={() => onToggle(i.id)} mark={chosen.includes(i.id) && <span className="picked"><Icon.Yes /></span>} />)}
          </div>
        </section>
      ))}
    </Sheet>
  );
}
