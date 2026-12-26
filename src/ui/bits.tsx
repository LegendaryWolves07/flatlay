import type { ReactNode } from 'react';
import type { Colour, Item } from '../types';
import { COLOURS, displayName } from '../lib/catalog';
import { shownKey, type ImageSize } from '../lib/images';
import { useImageUrl } from '../images/urls';
import { sizeOf } from '../lib/stage';
import { SwingTag } from './icons';

export function Garment({ item, size = 'thumb', alt }: { item: Item; size?: ImageSize; alt?: string }) {
  const url = useImageUrl(shownKey(item, size));
  const s = sizeOf(item);
  const framed = item.variant === 'original' && !!item.sizes.cutout;
  return url
    ? <img className={`garment ${framed ? 'framed' : ''}`} src={url} alt={alt ?? displayName(item)} width={s.w} height={s.h} draggable={false} />
    : <span className="garment" style={{ aspectRatio: `${s.w} / ${s.h}` }} />;
}

export function ItemTile({ item, onClick, mark, pressed }: { item: Item; onClick: () => void; mark?: ReactNode; pressed?: boolean }) {
  return (
    <button className={`tile ${pressed ? 'on' : ''}`} onClick={onClick} aria-pressed={pressed} aria-label={displayName(item) + (item.status === 'considering' ? ', considering' : '')}>
      <span className="tile-pic">
        <Garment item={item} alt="" />
        {item.status === 'considering' && <SwingTag />}
        {mark}
      </span>
      <span className="tile-name">{displayName(item)}</span>
    </button>
  );
}

export function Segments<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

export function Chips<T extends string>({ label, options, selected, onToggle }: {
  label: string; options: { id: T; label: string }[]; selected: T[]; onToggle: (id: T) => void;
}) {
  return (
    <fieldset className="chips"><legend>{label}</legend>
      {options.map((o) => <button key={o.id} type="button" className="chip" aria-pressed={selected.includes(o.id)} onClick={() => onToggle(o.id)}>{o.label}</button>)}
    </fieldset>
  );
}

export function Swatches({ label, selected, onToggle }: { label: string; selected: Colour[]; onToggle: (id: Colour) => void }) {
  return (
    <fieldset className="swatches"><legend>{label}</legend>
      {COLOURS.map((c) => (
        <button key={c.id} type="button" className="swatch" aria-pressed={selected.includes(c.id)} onClick={() => onToggle(c.id)}>
          <i style={{ background: c.css }} /><span>{c.label}</span>
        </button>
      ))}
    </fieldset>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><h2>{title}</h2><p>{children}</p>{action}</div>;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const toggled = <T,>(xs: T[], x: T): T[] => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
export const isPhoneLike = () => matchMedia('(pointer: coarse)').matches;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
