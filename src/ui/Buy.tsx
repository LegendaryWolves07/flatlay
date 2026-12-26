import { useMemo, useState } from 'react';
import type { Item } from '../types';
import { combosFor, countYes, verdictId } from '../lib/compose';
import { displayName, sortItems } from '../lib/catalog';
import { autoLayout } from '../lib/stage';
import { clearVerdict, setVerdict, useStore } from '../store';
import { Empty, ItemTile, plural } from './bits';
import * as Icon from './icons';
import { go } from './router';
import { OutfitView, useById } from './Stage';

export function BuyList() {
  const { items, verdicts } = useStore();
  const options = sortItems(items.filter((i) => i.status === 'considering'), 'newest');
  return (
    <div className="page">
      <header className="page-head"><h1>Buy check</h1></header>
      {options.length === 0 ? (
        <Empty title="Nothing to check" action={<button className="btn primary" onClick={() => go('wardrobe')}>Go to wardrobe</button>}>
          Add something you’re thinking of buying and mark it “Considering it”. You’ll see every outfit it makes with clothes you own.
        </Empty>
      ) : (
        <>
          <p className="lead">Pick something you’re considering to see what it goes with.</p>
          <div className="tiles roomy">
            {options.map((i) => {
              const space = combosFor(i, items);
              const { yes, judged } = countYes(i.id, space, verdicts);
              return (
                <div key={i.id}>
                  <ItemTile item={i} onClick={() => go(`buy/${i.id}`)} />
                  <p className="tile-meta">{space.count === 0 ? 'No outfits yet' : judged ? `${yes} yes of ${judged} checked` : plural(space.count, 'outfit')}</p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function BuyCheck({ id }: { id: string }) {
  const { items } = useStore();
  const item = items.find((i) => i.id === id);
  if (!item) return <div className="page"><Empty title="This item is gone" action={<button className="btn primary" onClick={() => go('buy', true)}>Back to Buy check</button>}>It may have been deleted.</Empty></div>;
  return <Deck candidate={item} />;
}

const PAGE = 24;

function Deck({ candidate }: { candidate: Item }) {
  const { items, verdicts } = useStore();
  const byId = useById(items);
  const space = useMemo(() => combosFor(candidate, items), [candidate, items]);
  const answers = useMemo(() => new Map(verdicts.filter((v) => v.candidateId === candidate.id).map((v) => [v.id, v.value])), [verdicts, candidate.id]);
  const { yes, judged } = countYes(candidate.id, space, verdicts);

  const keyAt = (i: number) => verdictId(candidate.id, space.at(i).map((x) => x.id));
  const nextOpen = (from: number, known = answers) => {
    for (let k = 0; k < space.count; k++) { const i = (from + k) % space.count; if (!known.has(keyAt(i))) return i; }
    return -1;
  };
  const [at, setAt] = useState(() => Math.max(0, space.count ? nextOpen(0) : 0));
  const [all, setAll] = useState(() => space.count > 0 && judged === space.count);
  const [shown, setShown] = useState(PAGE);
  const index = Math.min(at, Math.max(0, space.count - 1));
  const answer = space.count ? answers.get(keyAt(index)) : undefined;

  const mark = async (value: 'yes' | 'no') => {
    const itemIds = space.at(index).map((x) => x.id);
    const key = verdictId(candidate.id, itemIds);
    if (answer === value) { await clearVerdict(key); return; }
    await setVerdict({ id: key, candidateId: candidate.id, itemIds, value, at: Date.now() });
    const next = nextOpen(index + 1, new Map(answers).set(key, value));
    if (next < 0) setAll(true); else setAt(next);
  };
  const step = (d: number) => setAt((index + d + space.count) % space.count);
  const layout = (i: number) => autoLayout(space.at(i));

  return (
    <div className="editor buy">
      <header className="editor-head">
        <button className="icon-btn" onClick={() => go('buy')} aria-label="Back to Buy check"><Icon.Back /></button>
        <span className="title-btn">{displayName(candidate)}</span>
        {space.count > 0 && <button className="btn small" onClick={() => setAll(!all)}>{all ? <>One by one</> : <><Icon.Grid />See all</>}</button>}
      </header>

      {space.count === 0 ? (
        <Empty title="No outfits yet" action={<button className="btn primary" onClick={() => go('wardrobe')}>Go to wardrobe</button>}>To see what this goes with, add {space.missing}.</Empty>
      ) : (
        <>
          <div className="tally" role="status"><strong>{yes}</strong><span>{yes === 1 ? 'yes' : 'yeses'}<small>{judged} of {plural(space.count, 'outfit')} checked</small></span></div>
          {all ? (
            <div className="boards all">
              {Array.from({ length: Math.min(shown, space.count) }, (_, i) => {
                const a = answers.get(keyAt(i));
                return (
                  <button key={i} className={`board ${a ?? ''}`} aria-label={`Outfit ${i + 1}, ${a ?? 'not checked'}`} onClick={() => { setAt(i); setAll(false); }}>
                    <OutfitView pieces={layout(i)} byId={byId} />
                    {a && <span className={`mark ${a}`}>{a === 'yes' ? <Icon.Yes /> : <Icon.No />}</span>}
                  </button>
                );
              })}
              {shown < space.count && <button className="btn more" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, space.count - shown)} more</button>}
            </div>
          ) : (
            <>
              <div className="stage-wrap"><OutfitView key={index} pieces={layout(index)} byId={byId} size="full" label={space.at(index).map(displayName).join(', ')} /></div>
              <div className="panel">
                <div className="stepper">
                  <button className="icon-btn" onClick={() => step(-1)} disabled={space.count < 2} aria-label="Previous outfit"><Icon.Back /></button>
                  <span>Outfit {(index + 1).toLocaleString()} of {space.count.toLocaleString()}</span>
                  <button className="icon-btn" onClick={() => step(1)} disabled={space.count < 2} aria-label="Next outfit"><Icon.Next /></button>
                </div>
                <div className="pair verdict">
                  <button className="btn big" aria-pressed={answer === 'no'} onClick={() => void mark('no')}><Icon.No />No</button>
                  <button className="btn big" aria-pressed={answer === 'yes'} onClick={() => void mark('yes')}><Icon.Yes />Yes</button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
