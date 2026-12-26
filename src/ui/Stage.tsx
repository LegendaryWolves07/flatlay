import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as RPE, type ReactNode } from 'react';
import type { Item, Piece } from '../types';
import { STAGE_H, aspectOf, clampPiece } from '../lib/stage';
import { displayName } from '../lib/catalog';
import { Garment } from './bits';
import { hitTest } from './hit';
import * as Icon from './icons';

type ById = Map<string, Item>;
export const useById = (items: Item[]): ById => useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

const place = (p: Piece, i: Item): CSSProperties => {
  const h = p.w * aspectOf(i);
  return { left: `${(p.cx - p.w / 2) * 100}%`, top: `${((p.cy - h / 2) / STAGE_H) * 100}%`, width: `${p.w * 100}%`, height: `${(h / STAGE_H) * 100}%` };
};

/** An outfit that can only be looked at. */
export function OutfitView({ pieces, byId, size = 'thumb', label }: { pieces: Piece[]; byId: ById; size?: 'thumb' | 'full'; label?: string }) {
  return (
    <div className="stage still" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {pieces.map((p) => { const i = byId.get(p.itemId); return i && <div key={p.id} className="piece" style={place(p, i)}><Garment item={i} size={size} alt="" /></div>; })}
    </div>
  );
}

/** Pointer position in canvas units. */
const toUnits = (el: HTMLElement, e: { clientX: number; clientY: number }) => {
  const r = el.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.width };
};

/** Older iOS versions can still scroll the page during a drag; this stops them. */
function useNoScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current!;
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, [ref]);
}

/* ---------- Arrange: drag, pinch, resize ---------- */

export function ArrangeStage({ pieces, byId, selected, onSelect, onChange, children }: {
  pieces: Piece[]; byId: ById; selected: string | null; onSelect: (id: string | null) => void; onChange: (p: Piece[]) => void; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useNoScroll(ref);
  const [live, setLive] = useState<Piece | null>(null);
  const liveRef = useRef<Piece | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ start: Piece; at: { x: number; y: number }; spread: number; mode: 'move' | 'pinch' | 'handle' } | null>(null);
  const update = (p: Piece | null) => { liveRef.current = p; setLive(p); };

  const centre = () => { const ps = [...pointers.current.values()]; return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length }; };
  const spread = () => { const [a, b] = [...pointers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  const begin = (piece: Piece, mode: 'move' | 'pinch' | 'handle', at: { x: number; y: number }) => {
    const s = mode === 'pinch' ? spread() : mode === 'handle' ? Math.hypot(at.x - piece.cx, at.y - piece.cy) : 1;
    gesture.current = { start: piece, at, spread: Math.max(s, 0.02), mode };
    update(piece);
  };

  const down = (e: RPE<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = ref.current!;
    const at = toUnits(el, e);
    el.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, at);
    const current = liveRef.current ?? pieces.find((p) => p.id === selected);
    if (pointers.current.size === 2 && current) return begin(current, 'pinch', centre());
    if (pointers.current.size > 1) return;
    if ((e.target as HTMLElement).closest('[data-handle]') && current) return begin(current, 'handle', at);
    const hit = hitTest(pieces, byId, at, selected);
    onSelect(hit?.id ?? null);
    if (hit) begin(hit, 'move', at);
  };

  const move = (e: RPE<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, toUnits(ref.current!, e));
    const g = gesture.current;
    if (!g) return;
    const item = byId.get(g.start.itemId);
    if (!item) return;
    const now = centre();
    const next = { ...g.start };
    if (g.mode === 'handle') next.w = g.start.w * (Math.hypot(now.x - g.start.cx, now.y - g.start.cy) / g.spread);
    else {
      next.cx += now.x - g.at.x;
      next.cy += now.y - g.at.y;
      if (g.mode === 'pinch' && pointers.current.size === 2) next.w = g.start.w * (spread() / g.spread);
    }
    update(clampPiece(next, aspectOf(item)));
  };

  const up = (e: RPE<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const p = liveRef.current;
    // Lifting one finger of a pinch carries on as a drag with the other.
    if (pointers.current.size === 1 && p) return begin(p, 'move', centre());
    if (pointers.current.size) return;
    const g = gesture.current;
    gesture.current = null;
    update(null);
    if (g && p) {
      const before = pieces.find((q) => q.id === p.id);
      if (before && (before.cx !== p.cx || before.cy !== p.cy || before.w !== p.w)) onChange(pieces.map((q) => (q.id === p.id ? p : q)));
    }
  };

  const shown = live ? pieces.map((p) => (p.id === live.id ? live : p)) : pieces;
  const sel = shown.find((p) => p.id === selected);
  const selItem = sel && byId.get(sel.itemId);
  return (
    <div ref={ref} className="stage live" data-testid="stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {shown.map((p) => {
        const i = byId.get(p.itemId);
        return i && (
          <button key={p.id} type="button" className="piece" data-piece={p.id} style={place(p, i)} aria-label={displayName(i)} aria-pressed={p.id === selected}
            onClick={(e) => { if (e.detail === 0) onSelect(p.id); }}>
            <Garment item={i} size="full" alt="" />
          </button>
        );
      })}
      {sel && selItem && <div className={`basting ${live ? 'moving' : ''}`} style={place(sel, selItem)}><span className="handle" data-handle /></div>}
      {children}
    </div>
  );
}

/* ---------- Swap: tap to lock, flick to change ---------- */

export function SwapStage({ pieces, byId, onLock, onFlick, onFlickAll, children }: {
  pieces: Piece[]; byId: ById; onLock: (id: string) => void; onFlick: (id: string, dir: 1 | -1) => void; onFlickAll: (dir: 1 | -1) => void; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useNoScroll(ref);
  const start = useRef<{ x: number; y: number; id: string | null; pointer: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string | null; dx: number } | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);

  const down = (e: RPE<HTMLDivElement>) => {
    if (e.button !== 0 || start.current) return;
    ref.current!.setPointerCapture(e.pointerId);
    const hit = hitTest(pieces, byId, toUnits(ref.current!, e), null);
    start.current = { x: e.clientX, y: e.clientY, id: hit?.id ?? null, pointer: e.pointerId };
  };
  const move = (e: RPE<HTMLDivElement>) => {
    const s = start.current;
    if (s?.pointer === e.pointerId) setDrag({ id: s.id, dx: e.clientX - s.x });
  };
  const end = (e: RPE<HTMLDivElement>, cancelled = false) => {
    const s = start.current;
    if (s?.pointer !== e.pointerId) return;
    start.current = null;
    setDrag(null);
    if (cancelled) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) < 8) { if (s.id) onLock(s.id); return; }
    if (Math.abs(dx) < 28 || Math.abs(dx) < Math.abs(dy)) return;
    const d = dx < 0 ? 1 : -1;
    setDir(d);
    if (s.id) onFlick(s.id, d); else onFlickAll(d);
  };
  const key = (e: KeyboardEvent, id: string) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setDir(d);
    onFlick(id, d);
  };

  return (
    <div ref={ref} className="stage live swap" data-testid="stage" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={(e) => end(e, true)}>
      {pieces.map((p) => {
        const i = byId.get(p.itemId);
        if (!i) return null;
        const pulled = drag && !p.locked && (drag.id === p.id || drag.id === null);
        return (
          <button key={p.id} type="button" className={`piece ${p.locked ? 'locked' : ''}`} data-piece={p.id} data-item={p.itemId}
            style={{ ...place(p, i), transform: pulled ? `translateX(${drag.dx * 0.6}px)` : undefined }}
            aria-pressed={!!p.locked} aria-label={`${displayName(i)}, ${p.locked ? 'locked' : 'unlocked'}`}
            onClick={(e) => { if (e.detail === 0) onLock(p.id); }} onKeyDown={(e) => key(e, p.id)}>
            <span key={p.itemId} className={dir > 0 ? 'in-right' : 'in-left'}><Garment item={i} size="full" alt="" /></span>
          </button>
        );
      })}
      {pieces.map((p) => {
        const i = byId.get(p.itemId);
        return i && <span key={p.id} className={`lockmark ${p.locked ? 'on' : ''}`} style={{ left: `${p.cx * 100}%`, top: `${(p.cy / STAGE_H) * 100}%` }}>{p.locked ? <Icon.Lock /> : <Icon.Unlock />}</span>;
      })}
      {children}
    </div>
  );
}
