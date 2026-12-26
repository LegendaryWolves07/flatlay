import { useState } from 'react';
import type { Item } from '../types';
import {
  CATEGORIES, NO_FILTER, SORTS, categoryInfo, colourInfo, filterItems, groupItems, type Filter, type SortKey,
} from '../lib/catalog';
import { deleteItems, outfitsUsing, useStore } from '../store';
import { AddClothes } from './AddClothes';
import { EditItem } from './EditItem';
import { Chips, Empty, ItemTile, Segments, Swatches, isIOS, isInstalled, plural, toggled } from './bits';
import * as Icon from './icons';
import { Sheet, confirm, toast } from './overlay';

const remembered = (): SortKey => {
  const s = localStorage.getItem('sort');
  return SORTS.some((x) => x.id === s) ? (s as SortKey) : 'category';
};
let keptFilter: Filter = NO_FILTER;

export async function removeSamples(items: Item[]) {
  const samples = items.filter((i) => i.sample);
  const used = outfitsUsing(new Set(samples.map((i) => i.id))).length;
  const body = used ? `They’ll also be taken out of ${plural(used, 'outfit')}. Your own clothes stay.` : 'Your own clothes stay.';
  if (await confirm(`Remove ${plural(samples.length, 'sample item')}?`, 'Remove samples', body)) {
    await deleteItems(samples);
    toast('Samples removed');
  }
}

export function WardrobePage() {
  const { items } = useStore();
  const [filter, setFilterState] = useState(keptFilter);
  const [sort, setSortState] = useState(remembered);
  const [open, setOpen] = useState<'filter' | 'add' | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [hint, setHint] = useState(() => isIOS() && !isInstalled() && !localStorage.getItem('hint-seen'));
  const setFilter = (f: Filter) => { keptFilter = f; setFilterState(f); };
  const setSort = (s: SortKey) => { localStorage.setItem('sort', s); setSortState(s); };

  const shown = filterItems(items, filter);
  const samples = items.filter((i) => i.sample).length;
  const active = filter.categories.length + filter.colours.length;
  const editItem = items.find((i) => i.id === editing);

  return (
    <div className="page wardrobe">
      <header className="page-head">
        <h1>Wardrobe</h1>
        {items.length > 0 && (
          <Segments label="Show" value={filter.status} onChange={(status) => setFilter({ ...filter, status })}
            options={[{ id: 'all', label: 'All' }, { id: 'owned', label: 'Owned' }, { id: 'considering', label: 'Considering' }]} />
        )}
      </header>

      {hint && (
        <aside className="note">
          <p><strong>Install before adding clothes.</strong> In Safari’s menu, tap Share, then Add to Home Screen (it may be under View More). Clothes added in Safari don’t carry over.</p>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => { localStorage.setItem('hint-seen', '1'); setHint(false); }}><Icon.No /></button>
        </aside>
      )}
      {samples > 0 && (
        <aside className="note">
          <p>{samples === items.length ? 'These are samples to try things out with.' : `${plural(samples, 'sample item')} still here.`}</p>
          <button className="link" onClick={() => void removeSamples(items)}>Remove samples</button>
        </aside>
      )}
      {active > 0 && (
        <div className="active-filters">
          {filter.categories.map((c) => <button key={c} className="chip on" onClick={() => setFilter({ ...filter, categories: toggled(filter.categories, c) })} aria-label={`Stop filtering by ${categoryInfo(c).label}`}>{categoryInfo(c).label}<Icon.No /></button>)}
          {filter.colours.map((c) => <button key={c} className="chip on" onClick={() => setFilter({ ...filter, colours: toggled(filter.colours, c) })} aria-label={`Stop filtering by ${colourInfo(c).label}`}>{colourInfo(c).label}<Icon.No /></button>)}
        </div>
      )}

      {items.length === 0 ? (
        <Empty title="Nothing here yet">Add photos of clothes you own, or ones you’re thinking of buying. One item per photo on a plain background works best.</Empty>
      ) : shown.length === 0 ? (
        <Empty title="No matches" action={<button className="btn" onClick={() => setFilter(NO_FILTER)}>Show everything</button>}>Nothing in your wardrobe fits these filters.</Empty>
      ) : (
        groupItems(shown, sort).map((g) => (
          <section key={g.label} className="group">
            {g.label && <h2>{g.label}</h2>}
            <div className="tiles">{g.items.map((i) => <ItemTile key={i.id} item={i} onClick={() => setEditing(i.id)} />)}</div>
          </section>
        ))
      )}

      <div className="actions">
        {items.length > 0 && <button className="btn" onClick={() => setOpen('filter')}><Icon.Sliders />Sort and filter</button>}
        <button className="btn primary" onClick={() => setOpen('add')}><Icon.Plus />Add clothes</button>
      </div>

      {open === 'filter' && (
        <Sheet title="Sort and filter" onClose={() => setOpen(null)} footer={
          <>
            <button className="btn quiet" onClick={() => setFilter(NO_FILTER)}>Clear filters</button>
            <button className="btn primary" onClick={() => setOpen(null)}>Show {plural(shown.length, 'item')}</button>
          </>
        }>
          <Chips label="Sort by" options={SORTS} selected={[sort]} onToggle={setSort} />
          <Chips label="Category" options={CATEGORIES} selected={filter.categories} onToggle={(c) => setFilter({ ...filter, categories: toggled(filter.categories, c) })} />
          <Swatches label="Colour" selected={filter.colours} onToggle={(c) => setFilter({ ...filter, colours: toggled(filter.colours, c) })} />
        </Sheet>
      )}
      {open === 'add' && <AddClothes onClose={() => setOpen(null)} />}
      {editItem && <EditItem key={editItem.id} item={editItem} onClose={() => setEditing(null)} />}
    </div>
  );
}
