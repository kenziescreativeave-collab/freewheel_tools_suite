import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { WHEEL_PALETTES } from '../../lib/palettes.js';
import { playTick, playWin, setSoundVolume } from '../../lib/audio.js';
import { fireConfetti } from '../../lib/confetti.js';
import { randomFloat, randomInt } from '../../lib/random.js';

const TAU = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2; // pointer sits at 12 o'clock

const mod = (a, n) => ((a % n) + n) % n;

/** Accepts strings or {label, weight, color, id}. Keeps the original index for callers. */
function normalizeItems(items) {
  return (items || [])
    .map((it, index) => {
      const obj = typeof it === 'string' ? { label: it } : it || {};
      return {
        index,
        id: obj.id ?? String(index),
        label: String(obj.label ?? '').trim(),
        weight: obj.weight === undefined ? 1 : Number(obj.weight),
        color: obj.color,
      };
    })
    .filter((it) => it.label !== '' && it.weight > 0);
}

function buildSegments(items, palette) {
  const valid = normalizeItems(items);
  const total = valid.reduce((s, it) => s + it.weight, 0);
  let acc = 0;
  return valid.map((it, i) => {
    const sweep = total > 0 ? (it.weight / total) * TAU : 0;
    const seg = { ...it, position: i, start: acc, sweep, color: it.color || palette[i % palette.length] };
    acc += sweep;
    return seg;
  });
}

/** Weighted random choice. Uses crypto randomness only. */
function chooseSegment(segments) {
  const total = segments.reduce((s, seg) => s + seg.weight, 0);
  let r = randomFloat() * total;
  for (const seg of segments) {
    if (r < seg.weight) return seg;
    r -= seg.weight;
  }
  return segments[segments.length - 1];
}

/**
 * Final rotation so that a random point inside `seg` lands under the pointer,
 * plus `extraTurns` full revolutions for the deceleration animation.
 */
function computeTargetRotation(current, seg, extraTurns) {
  const jitter = (randomFloat() - 0.5) * seg.sweep * 0.8;
  const aim = seg.start + seg.sweep / 2 + jitter;
  const desired = POINTER_ANGLE - aim;
  const delta = mod(desired - current, TAU);
  return current + delta + extraTurns * TAU;
}

/** Index of the segment currently under the pointer for a given rotation. */
function segmentIndexAt(segments, rot) {
  if (!segments.length) return -1;
  const a = mod(POINTER_ANGLE - rot, TAU);
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (a >= s.start && a < s.start + s.sweep) return i;
  }
  return segments.length - 1;
}

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function readableTextColor(bg, fallback) {
  const rgb = hexToRgb(bg);
  if (!rgb) return fallback;
  const [r, g, b] = rgb.map((v) => v / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.6 ? '#111111' : '#ffffff';
}

function truncateToWidth(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1);
  return s + '…';
}

/**
 * Reusable canvas spinner.
 *
 * Props
 *  items           string[] | {label, weight?, color?, id?}[]
 *  palette         'classic' | 'pastel' | 'neon' | 'ocean' | 'sunset' | 'mono' | hex[]
 *  spinDuration    ms (default 5000)
 *  minTurns        full revolutions before stopping (default 4)
 *  soundEnabled    tick/win sounds (default true)
 *  volume          0..1 master sound volume (default 0.5)
 *  confetti        confetti on win (default true)
 *  onSpinStart()
 *  onFinish(segment)  segment = {id, label, weight, color, index}
 *  onRemoveWinner(segment)  shows a "Remove Winner" button in the winner banner
 *  showSpinButton  (default true)
 *  spinLabel       (default 'Spin')
 *  showBanner      big winner overlay (default true)
 *  textColor       fallback label color (default '#ffffff')
 *  borderColor     segment separators (default '#ffffff')
 *  rimColor        outer ring (default '#1b1c20')
 *  pointerColor    (default '#ffffff')
 *  maxSize         max CSS width in px (default 480)
 *  className       extra class on root
 *
 * Imperative (ref): spin(), isSpinning(), dismissWinner()
 */
const CanvasWheel = forwardRef(function CanvasWheel(
  {
    items = [],
    palette = 'classic',
    spinDuration = 5000,
    minTurns = 4,
    soundEnabled = true,
    volume = 0.5,
    confetti = true,
    onSpinStart,
    onFinish,
    onRemoveWinner,
    showSpinButton = true,
    spinLabel = 'Spin',
    showBanner = true,
    textColor = '#ffffff',
    borderColor = '#ffffff',
    rimColor = '#1b1c20',
    pointerColor = '#ffffff',
    maxSize = 480,
    className = '',
  },
  ref,
) {
  const colors = Array.isArray(palette) ? palette : (WHEEL_PALETTES[palette] || WHEEL_PALETTES.classic).colors;
  const segments = buildSegments(items, colors);
  const itemsKey = segments.map((s) => `${s.label}|${s.weight}`).join('\n');

  const canvasRef = useRef(null);
  const rotRef = useRef(0);
  const rafRef = useRef(null);
  const spinningRef = useRef(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  // Latest props for the animation loop (avoids stale closures).
  const latest = useRef({});
  latest.current = {
    segments,
    colors,
    spinDuration,
    minTurns,
    soundEnabled,
    confetti,
    onSpinStart,
    onFinish,
    textColor,
    borderColor,
    rimColor,
  };

  const draw = useCallback((rot) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { segments: segs, textColor: fallbackText, borderColor: border, rimColor: rim } = latest.current;
    const size = canvas.clientWidth;
    if (!size) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const c = size / 2;
    const r = size / 2 - 10;

    ctx.save();
    ctx.translate(c, c);

    // Rim
    ctx.beginPath();
    ctx.arc(0, 0, r + 8, 0, TAU);
    ctx.fillStyle = rim;
    ctx.fill();

    if (!segs.length) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fillStyle = '#2a2b31';
      ctx.fill();
    }

    const n = segs.length;
    segs.forEach((seg) => {
      const a0 = seg.start + rot;
      const a1 = a0 + seg.sweep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = border;
      ctx.stroke();
    });

    // Labels, drawn after all segments so they sit on top.
    segs.forEach((seg) => {
      if (seg.sweep <= 0) return;
      const mid = seg.start + rot + seg.sweep / 2;
      const fontSize = Math.max(10, Math.min(22, 26 - n * 0.4, r * seg.sweep * 0.5));
      ctx.save();
      ctx.rotate(mid);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = seg.color && /^#/.test(seg.color) ? readableTextColor(seg.color, fallbackText) : fallbackText;
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
      const maxW = r * 0.66;
      ctx.fillText(truncateToWidth(ctx, seg.label, maxW), r * 0.92, 0);
      ctx.restore();
    });

    // Hub
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.07, 0, TAU);
    ctx.fillStyle = rim;
    ctx.fill();

    ctx.restore();
  }, []);

  // Redraw when items/palette change or the canvas resizes.
  useEffect(() => {
    draw(rotRef.current);
  }, [itemsKey, palette, textColor, borderColor, rimColor, draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => draw(rotRef.current));
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [draw]);

  // Clear the winner banner whenever the entries change (e.g. after Remove Winner).
  useEffect(() => {
    setWinner(null);
  }, [itemsKey]);

  useEffect(() => {
    setSoundVolume(volume);
  }, [volume]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const spin = useCallback(() => {
    const { segments: segs, spinDuration: dur, minTurns: turns, soundEnabled: snd, confetti: conf, onSpinStart: onStart, onFinish: onDone } =
      latest.current;
    if (spinningRef.current || segs.length < 1) return;

    const chosen = chooseSegment(segs);
    const from = rotRef.current;
    const to = computeTargetRotation(from, chosen, turns + randomInt(0, 2));
    const startedAt = performance.now();
    let lastIdx = segmentIndexAt(segs, from);

    spinningRef.current = true;
    setIsSpinning(true);
    setWinner(null);
    onStart?.();

    const frame = (now) => {
      const t = Math.min(1, (now - startedAt) / dur);
      const eased = 1 - Math.pow(1 - t, 4); // quartic ease-out: fast start, long deceleration
      const rot = from + (to - from) * eased;
      rotRef.current = rot;
      draw(rot);

      const idx = segmentIndexAt(segs, rot);
      if (idx !== lastIdx) {
        lastIdx = idx;
        if (snd) playTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
        return;
      }

      rotRef.current = to;
      draw(to);
      spinningRef.current = false;
      setIsSpinning(false);
      const result = {
        id: chosen.id,
        label: chosen.label,
        weight: chosen.weight,
        color: chosen.color,
        index: chosen.index,
      };
      setWinner(result);
      if (snd) playWin();
      if (conf) fireConfetti();
      onDone?.(result);
    };
    rafRef.current = requestAnimationFrame(frame);
  }, [draw]);

  useImperativeHandle(
    ref,
    () => ({
      spin,
      isSpinning: () => spinningRef.current,
      dismissWinner: () => setWinner(null),
    }),
    [spin],
  );

  const empty = segments.length < 2;

  return (
    <div className={`cw-root ${className}`} style={{ maxWidth: maxSize }}>
      <div className="cw-stage">
        <canvas ref={canvasRef} className="cw-canvas" aria-label="Spinner wheel" role="img" />
        <div className="cw-pointer" style={{ borderTopColor: pointerColor }} aria-hidden="true" />
        {showBanner && winner && (
          <div className="cw-winner" role="status" onClick={() => setWinner(null)} title="Click to dismiss">
            <div className="cw-winner-kicker">Winner</div>
            <div className="cw-winner-name">{winner.label}</div>
            {onRemoveWinner && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={(e) => {
                  e.stopPropagation();
                  const w = winner;
                  setWinner(null);
                  onRemoveWinner(w);
                }}
              >
                Remove Winner
              </button>
            )}
          </div>
        )}
      </div>
      {empty && <p className="muted cw-hint">Add at least two entries to spin.</p>}
      {showSpinButton && (
        <button type="button" className="btn btn-primary btn-lg cw-spin" onClick={spin} disabled={empty || isSpinning}>
          {isSpinning ? 'Spinning…' : spinLabel}
        </button>
      )}
    </div>
  );
});

export default CanvasWheel;
