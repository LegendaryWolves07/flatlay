import { useState } from 'react';
import type { Outfit } from '../types';
import { newId } from '../lib/id';
import { deleteOutfit, duplicateOutfit, saveOutfit, useStore } from '../store';
import { Empty, plural } from './bits';
import { dropDraft, useDrafts } from './drafts';
import * as Icon from './icons';
import { Sheet, confirm, promptName, toast } from './overlay';
import { go } from './router';
import { OutfitView, useById } from './Stage';

export function OutfitsPage() {
  const { items, outfits } = useStore();
  const byId = useById(items);
  const [menu, setMenu] = useState<Outfit | null>(null);
  const [drafts, refresh] = useDrafts();
  const sorted = [...outfits].sort((a, b) => b.updatedAt - a.updatedAt);

  const rename = async (o: Outfit) => {
    setMenu(null);
    const name = await promptName('Rename outfit', o.name);
    if (name && name !== o.name) { await saveOutfit({ ...o, name, updatedAt: Date.now() }); toast('Renamed'); }
  };
  const copy = async (o: Outfit) => { setMenu(null); const c = await duplicateOutfit(o); toast(`Saved as ${c.name}`); };
  const remove = async (o: Outfit) => {
    setMenu(null);
    if (!(await confirm(`Delete ${o.name}?`, 'Delete outfit', 'The clothes in it stay in your wardrobe.'))) return;
    await deleteOutfit(o.id);
    await dropDraft(o.id);
    refresh();
    toast('Outfit deleted');
  };

  return (
    <div className="page">
      <header className="page-head"><h1>Outfits</h1></header>
      {drafts.map((d) => (
        <aside className="note" key={d.id}>
          <p>{d.name} has unsaved changes.</p>
          <button className="link" onClick={() => go(`outfit/${d.id}`)}>Continue</button>
          <button className="link" onClick={async () => { if (await confirm(`Discard unsaved changes to ${d.name}?`, 'Discard changes')) { await dropDraft(d.id); refresh(); } }}>Discard</button>
        </aside>
      ))}
      {sorted.length === 0 ? (
        <Empty title="No outfits yet">
          {items.length ? 'Lay some clothes out on the canvas, or let Shuffle suggest a combination.' : 'Add clothes to your wardrobe first, then lay them out here.'}
        </Empty>
      ) : (
        <div className="boards">
          {sorted.map((o) => (
            <article key={o.id} className="board">
              <a href={`#/outfit/${o.id}`} aria-label={`Open ${o.name}`}><OutfitView pieces={o.pieces} byId={byId} /></a>
              <div className="board-foot">
                <div><h2>{o.name}</h2><p>{plural(o.pieces.filter((p) => byId.has(p.itemId)).length, 'piece')}</p></div>
                <button className="icon-btn" aria-label={`Options for ${o.name}`} onClick={() => setMenu(o)}><Icon.More /></button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="actions">
        {items.length
          ? <button className="btn primary" onClick={() => go(`outfit/${newId()}`)}><Icon.Plus />New outfit</button>
          : <button className="btn primary" onClick={() => go('wardrobe')}>Go to wardrobe</button>}
      </div>
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)} className="ask">
          <div className="stack">
            <button className="btn" onClick={() => void rename(menu)}>Rename</button>
            <button className="btn" onClick={() => void copy(menu)}>Duplicate</button>
            <button className="btn danger-quiet" onClick={() => void remove(menu)}>Delete</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
