import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui/index.jsx';
import './presentation.css';

/**
 * Presentation state for one tool. `start`/`stop` toggle the fullscreen stage.
 * Esc exits. Body scroll is locked while presenting.
 */
export function usePresentation() {
  const [presenting, setPresenting] = useState(false);
  const start = useCallback(() => setPresenting(true), []);
  const stop = useCallback(() => setPresenting(false), []);

  useEffect(() => {
    if (!presenting) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') stop();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [presenting, stop]);

  return { presenting, start, stop };
}

/**
 * Full-viewport stage rendered into <body> so it covers app header, sidebars and footer.
 * The tool stays mounted underneath, so its state (entries, rotation, history) is preserved.
 */
export function PresentationOverlay({ open, onExit, title, children }) {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title || 'Presentation'} className="pres-overlay fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-between p-6 overflow-hidden text-slate-100">
      <div className="pres-controls absolute top-4 right-4 z-[70] flex items-center gap-3">
        {title && <span className="hidden sm:inline text-sm font-semibold text-slate-400 mr-2">{title}</span>}
        <button type="button" className="pres-exit rounded-full border border-slate-700 bg-slate-900/80 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-slate-500 hover:bg-slate-800" onClick={onExit}>
          Exit (Esc)
        </button>
      </div>
      {children}
    </div>,
    document.body,
  );
}

/**
 * Card placed below a tool's input: a collapsible data preview plus the Present button.
 * The button is only enabled when there is something to present.
 */
export function PresentationPreview({ summary, canPresent, onPresent, children, defaultOpen = false }) {
  return (
    <div className="mt-3 flex flex-wrap items-stretch gap-3">
      <details className="pres-preview min-w-0 flex-1 basis-64 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" open={defaultOpen}>
        <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-semibold text-[var(--text)]">
          Data preview
          {summary && <span className="ml-2 font-normal text-[var(--muted)]">{summary}</span>}
        </summary>
        <div className="max-h-56 overflow-y-auto border-t border-[var(--border)] px-4 py-2 text-sm">{children}</div>
      </details>
      <Button variant="primary" size="lg" className="pres-present-btn shrink-0" disabled={!canPresent} onClick={onPresent}>
        🖥️ Present Fullscreen
      </Button>
    </div>
  );
}

/** Scrollable list of rows for the preview card. Each row: { primary, secondary?, badge? }. */
export function PreviewList({ items, empty = 'Nothing parsed yet.' }) {
  if (!items.length) return <p className="py-2 text-[var(--muted)]">{empty}</p>;
  return (
    <ul className="m-0 list-none divide-y divide-[var(--border)] p-0">
      {items.map((it, i) => (
        <li key={it.key ?? i} className="flex items-center justify-between gap-3 py-1.5">
          <span className="min-w-0 break-words">
            <span className="font-semibold">{it.primary}</span>
            {it.secondary && <span className="ml-2 text-[var(--muted)]">{it.secondary}</span>}
          </span>
          {it.badge !== undefined && (
            <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--accent-ink)]">{it.badge}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Oversized winner card shown on top of the stage. */
export function WinnerModal({ name, kicker = 'Winner', onRemoveRedraw, onClose, removeLabel = 'Remove & Redraw', canRedraw = true }) {
  if (!name) return null;
  return (
    <div className="pres-winner-modal fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-sm" onClick={onClose}>
      <div role="status" className="pres-winner-card flex w-full max-w-4xl flex-col items-center gap-6 rounded-3xl border border-amber-300/40 bg-slate-900 px-8 py-12 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="text-sm font-bold uppercase tracking-[0.35em] text-amber-300">{kicker}</div>
        <div className="pres-winner-name break-words text-[clamp(2.5rem,9vw,7rem)] font-black leading-none text-white">{name}</div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onRemoveRedraw && (
            <Button variant="danger" size="lg" disabled={!canRedraw} onClick={onRemoveRedraw}>
              {removeLabel}
            </Button>
          )}
          <Button size="lg" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
