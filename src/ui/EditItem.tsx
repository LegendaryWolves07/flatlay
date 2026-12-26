import { useState } from 'react';
import type { Item } from '../types';
import { displayName } from '../lib/catalog';
import { deleteItems, outfitsUsing, updateItem } from '../store';
import { Garment, plural } from './bits';
import { ItemForm, type Draft } from './ItemForm';
import { Sheet, confirm, toast } from './overlay';

export function EditItem({ item, onClose }: { item: Item; onClose: () => void }) {
  const first: Draft = { name: item.name, category: item.category, colour: item.colour, status: item.status, variant: item.variant };
  const [draft, setDraft] = useState(first);
  const changed = (Object.keys(first) as (keyof Draft)[]).some((k) => first[k] !== draft[k]);

  const save = async () => {
    await updateItem({ ...item, ...draft, name: draft.name.trim(), category: draft.category ?? item.category });
    toast('Saved');
    onClose();
  };
  const remove = async () => {
    const used = outfitsUsing(new Set([item.id])).length;
    if (!(await confirm(`Delete ${displayName(item)}?`, 'Delete item', used ? `It will also be taken out of ${plural(used, 'outfit')}.` : 'Its photo will be deleted too.'))) return;
    await deleteItems([item]);
    toast('Item deleted');
    onClose();
  };
  const close = async () => {
    if (!changed || (await confirm('Discard your changes?', 'Discard changes'))) onClose();
  };

  return (
    <Sheet tall title={displayName(item)} onClose={() => void close()} footer={
      <>
        <button className="btn danger-quiet" onClick={() => void remove()}>Delete</button>
        <button className="btn primary" disabled={!changed} onClick={() => void save()}>Save changes</button>
      </>
    }>
      <ItemForm draft={draft} onChange={setDraft} canCut={!!item.sizes.cutout} preview={<Garment item={{ ...item, variant: draft.variant }} size="full" />} />
    </Sheet>
  );
}
