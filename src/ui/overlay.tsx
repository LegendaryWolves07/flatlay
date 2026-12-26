import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as Icon from './icons';

/** A panel that slides up from the bottom on a phone and sits in the middle on a computer. */
export function Sheet({ title, onClose, children, footer, tall, className = '' }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    // Start on the panel itself, not its close button. Typing panels focus their field.
    if (!d.contains(document.activeElement) || document.activeElement?.tagName !== 'INPUT') d.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={`sheet ${tall ? 'tall' : ''} ${className}`}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-in">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.No /></button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

/* ---------- Questions and short messages, callable from anywhere ---------- */

export interface Choice { label: string; value: string; danger?: boolean; quiet?: boolean }
interface Ask { title: string; body?: ReactNode; choices: Choice[]; resolve: (v: string | null) => void }
interface Toast { text: string; action?: { label: string; run: () => void }; key: number }

let showAsk: (a: Ask | null) => void = () => {};
let showToast: (t: Toast | null) => void = () => {};

export const ask = (title: string, choices: Choice[], body?: ReactNode): Promise<string | null> =>
  new Promise((resolve) => showAsk({ title, body, choices, resolve }));

export const confirm = async (title: string, action: string, body?: ReactNode, danger = true): Promise<boolean> =>
  (await ask(title, [{ label: action, value: 'yes', danger }, { label: 'Cancel', value: 'no', quiet: true }], body)) === 'yes';

export const toast = (text: string, action?: Toast['action']) => showToast({ text, action, key: Date.now() });

let askName: (a: { title: string; value: string; resolve: (v: string | null) => void } | null) => void = () => {};
export const promptName = (title: string, value: string): Promise<string | null> =>
  new Promise((resolve) => askName({ title, value, resolve }));

export function Overlays() {
  const [q, setQ] = useState<Ask | null>(null);
  const [n, setN] = useState<Parameters<typeof askName>[0]>(null);
  const [t, setT] = useState<Toast | null>(null);
  useEffect(() => { showAsk = setQ; showToast = setT; askName = setN; }, []);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), t.action ? 6000 : 2800);
    return () => clearTimeout(id);
  }, [t]);

  const answer = (v: string | null) => { q?.resolve(v); setQ(null); };
  const named = (v: string | null) => { n?.resolve(v); setN(null); };
  return (
    <>
      {q && (
        <Sheet title={q.title} onClose={() => answer(null)} className="ask">
          {q.body && <div className="ask-body">{q.body}</div>}
          <div className="stack">
            {q.choices.map((c) => (
              <button key={c.value} className={`btn ${c.danger ? 'danger' : c.quiet ? 'quiet' : ''}`} onClick={() => answer(c.value)}>{c.label}</button>
            ))}
          </div>
        </Sheet>
      )}
      {n && (
        <Sheet title={n.title} onClose={() => named(null)} className="ask">
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            named(String(new FormData(e.currentTarget).get('name')).trim() || null);
          }}>
            <input className="field" name="name" aria-label="Name" defaultValue={n.value} maxLength={60} autoFocus autoComplete="off" onFocus={(e) => e.currentTarget.select()} />
            <button className="btn primary">Rename</button>
          </form>
        </Sheet>
      )}
      <div className="toast-area" role="status">
        {t && (
          <div className="toast" key={t.key}>
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.action!.run(); setT(null); }}>{t.action.label}</button>}
          </div>
        )}
      </div>
    </>
  );
}
