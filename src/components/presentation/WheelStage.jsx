import { useEffect, useMemo, useRef, useState } from 'react';
import CanvasWheel from '../wheels/CanvasWheel.jsx';
import { WinnerModal } from './Presentation.jsx';

const labelOf = (item) => (typeof item === 'string' ? item : item?.label ?? '');

/**
 * Fullscreen wheel stage. Renders inside <PresentationOverlay>.
 * Props:
 *  items        entries (strings or {id,label,weight})
 *  palette      palette key or array of hex colours
 *  onFinish     (segment) => void, tool records history / picks backups
 *  onRemoveWinner (segment) => void, tool removes the entry; stage then redraws
 *  spinLabel    text for the giant button when idle
 */
export default function WheelStage({ items, palette, onFinish, onRemoveWinner, spinLabel = 'SPIN' }) {
  const wheelRef = useRef(null);
  const pendingRedraw = useRef(false);
  const [winner, setWinner] = useState(null);
  const [spinning, setSpinning] = useState(false);

  const itemsKey = useMemo(() => (items || []).map(labelOf).join('\n'), [items]);
  const count = (items || []).length;

  // After "Remove & Redraw", spin again once the tool has pushed the reduced list down.
  useEffect(() => {
    if (!pendingRedraw.current || count < 2) return;
    pendingRedraw.current = false;
    const t = setTimeout(() => wheelRef.current?.spin(), 350);
    return () => clearTimeout(t);
  }, [itemsKey, count]);

  const handleFinish = (seg) => {
    setSpinning(false);
    setWinner(seg);
    onFinish?.(seg);
  };

  const removeAndRedraw = () => {
    if (!winner) return;
    const w = winner;
    setWinner(null);
    pendingRedraw.current = count - 1 >= 2;
    onRemoveWinner?.(w);
  };

  const canSpin = count >= 2 && !spinning && !winner;

  return (
    <div className="pres-stage flex h-full w-full flex-col items-center justify-between gap-4 pt-14">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div style={{ width: 'min(76vh, 92vw)' }}>
          <CanvasWheel
            ref={wheelRef}
            items={items}
            palette={palette}
            maxSize={4000}
            showBanner={false}
            showSpinButton={false}
            confetti
            soundEnabled
            onSpinStart={() => setSpinning(true)}
            onFinish={handleFinish}
          />
        </div>
      </div>

      {count < 2 && (
        <p className="text-lg text-slate-400">Add at least two entries to spin.</p>
      )}

      <button
        type="button"
        onClick={() => wheelRef.current?.spin()}
        disabled={!canSpin}
        className="pres-spin mb-2 rounded-full bg-[var(--accent)] px-12 py-5 text-2xl font-black tracking-widest text-[var(--accent-ink)] shadow-[0_0_60px_-10px_var(--accent)] transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      >
        {spinning ? 'SPINNING…' : spinLabel}
      </button>

      <WinnerModal
        name={winner ? labelOf(winner) : null}
        kicker="Winner"
        onRemoveRedraw={onRemoveWinner ? removeAndRedraw : undefined}
        onClose={() => setWinner(null)}
      />
    </div>
  );
}
