import type { ReactNode } from 'react';
import type { Category, Colour, Status, Variant } from '../types';
import { CATEGORIES, categoryInfo } from '../lib/catalog';
import { Chips, Segments, Swatches } from './bits';

export interface Draft { name: string; category: Category | null; colour: Colour; status: Status; variant: Variant }

export function ItemForm({ draft, onChange, preview, canCut, problem }: {
  draft: Draft; onChange: (d: Draft) => void; preview: ReactNode; canCut: boolean; problem?: string;
}) {
  const patch = (p: Partial<Draft>) => onChange({ ...draft, ...p });
  return (
    <div className="item-form">
      <div className="preview">{preview}</div>
      {canCut && (
        <Segments label="Background" value={draft.variant} onChange={(variant) => patch({ variant })}
          options={[{ id: 'cutout', label: 'Background removed' }, { id: 'original', label: 'Original photo' }]} />
      )}
      {problem && <p className="problem">{problem}</p>}
      <Chips label="What is it?" options={CATEGORIES.map((c) => ({ id: c.id, label: c.one }))} selected={draft.category ? [draft.category] : []} onToggle={(category) => patch({ category })} />
      <Segments label="Do you own it?" value={draft.status} onChange={(status) => patch({ status })}
        options={[{ id: 'owned', label: 'I own it' }, { id: 'considering', label: 'Considering it' }]} />
      <Swatches label="Main colour" selected={[draft.colour]} onToggle={(colour) => patch({ colour })} />
      <label className="labelled">Name (optional)
        <input className="field" value={draft.name} maxLength={60} autoComplete="off" enterKeyHint="done"
          placeholder={draft.category ? `e.g. Favourite ${categoryInfo(draft.category).one.toLowerCase()}` : ''}
          onChange={(e) => patch({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </label>
    </div>
  );
}
