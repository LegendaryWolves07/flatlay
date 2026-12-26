import { useEffect, useState } from 'react';
import type { Item, Piece } from '../types';
import { flickPiece, flickUnlocked, missingForOutfit, shuffleOutfit, toggleLock } from '../lib/compose';
import { newId } from '../lib/id';
import { autoLayout } from '../lib/stage';
import { nextOutfitName, saveOutfit, useStore } from '../store';
import { Empty, Segments } from './bits';
import { keepDraft } from './drafts';
import { loadHitMap } from './hit';
import * as Icon from './icons';
import { toast } from './overlay';
import { go } from './router';
import { SwapStage, useById } from './Stage';

type Source = 'owned' | 'all';
/** Kept while the app is open, so changing tabs doesn't lose the outfit on screen. */
let kept: Piece[] = [];
let keptSource: Source = 'owned';

export function ShufflePage() {
  const { items } = useStore();
  const byId = useById(items);
  const [source, setSourceState] = useState<Source>(keptSource);
  const [pieces, setPiecesState] = useState<Piece[]>(() => kept.filter((p) => byId.has(p.itemId)));
  const setPieces = (p: Piece[]) => { kept = p; setPiecesState(p); };

  const poolFor = (s: Source) => (s === 'owned' ? items.filter((i) => i.status === 'owned') : items);
  const pool = poolFor(source);
  const locked = pieces.filter((p) => p.locked).map((p) => byId.get(p.itemId)).filter((i): i is Item => !!i);
  const missing = missingForOutfit(pool, locked);
  // Flicking an item that is locked or outside the pool still needs that item to be known.
  const flickPool = items.filter((i) => pool.includes(i) || pieces.some((p) => p.itemId === i.id));

  const shuffle = (s: Source = source) => {
    const next = shuffleOutfit(poolFor(s), locked, Math.random, pieces.map((p) => p.itemId));
    if (!next) return;
    const keep = new Map(pieces.filter((p) => p.locked).map((p) => [p.itemId, p]));
    setPieces(autoLayout(next).map((p) => keep.get(p.itemId) ?? p));
  };
  const setSource = (s: Source) => { keptSource = s; setSourceState(s); };

  useEffect(() => { if (!pieces.length && !missing) shuffle(); /* first visit */ }, []); // eslint-disable-line
  useEffect(() => { for (const p of pieces) { const i = byId.get(p.itemId); if (i) void loadHitMap(i); } }, [pieces, byId]);

  const asOutfit = () => { const now = Date.now(); return { id: newId(), name: nextOutfitName(), pieces: pieces.map((p) => ({ ...p, id: newId() })), createdAt: now, updatedAt: now }; };
  const save = async () => {
    const o = asOutfit();
    await saveOutfit(o);
    toast(`Saved as ${o.name}`, { label: 'Open', run: () => go(`outfit/${o.id}`) });
  };
  const arrange = async () => { const o = asOutfit(); await keepDraft(o); go(`outfit/${o.id}`); };

  return (
    <div className="page shuffle">
      <header className="page-head"><h1>Shuffle</h1>
        <Segments label="Use" value={source} onChange={setSource} options={[{ id: 'owned', label: 'Owned' }, { id: 'all', label: 'Owned and considering' }]} />
      </header>
      {!pieces.length && missing ? (
        <Empty title="Not enough clothes yet" action={<button className="btn primary" onClick={() => go('wardrobe')}>Go to wardrobe</button>}>
          {source === 'owned' ? 'From clothes you own, ' : ''}{source === 'owned' ? 'a' : 'A'} complete outfit still needs {missing}.
        </Empty>
      ) : (
        <>
          <div className="stage-wrap">
            <SwapStage pieces={pieces} byId={byId} onLock={(p) => setPieces(toggleLock(pieces, p))} onFlick={(p, d) => setPieces(flickPiece(pieces, p, d, flickPool))} onFlickAll={(d) => setPieces(flickUnlocked(pieces, d, flickPool))} />
          </div>
          <div className="panel">
            <p className="hint">{missing ? `To shuffle around the locked pieces, add ${missing}.` : 'Tap a piece to keep it. Flick one sideways to change just that piece.'}</p>
            <button className="btn primary big" disabled={!!missing} onClick={() => shuffle()}><Icon.Shuffle />Shuffle</button>
            <div className="pair">
              <button className="btn" disabled={!pieces.length} onClick={() => void arrange()}>Arrange</button>
              <button className="btn" disabled={!pieces.length} onClick={() => void save()}>Save outfit</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
