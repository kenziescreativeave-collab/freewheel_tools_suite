import { useEffect, useRef, useState } from 'react';
import { Button, Panel, Stat, Toggle, EmptyState } from '../ui/index.jsx';
import { randomInt } from '../../lib/random.js';
import { usePersistentState } from '../../lib/storage.js';
import { playCoinFlip } from '../../lib/audio.js';
import './games.css';

const FLIP_MS = 1400;
const HISTORY_LIMIT = 20;
const EDGE_LAYERS = [-4.5, -3, -1.5, 0, 1.5, 3, 4.5];
const DEFAULT_TALLY = { heads: 0, tails: 0, streakFace: null, streakCount: 0, longestFace: null, longest: 0 };

const faceName = (f) => (f === 'H' ? 'Heads' : 'Tails');
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function CoinFlip() {
  const [tally, setTally] = usePersistentState('coin.tally', DEFAULT_TALLY);
  const [history, setHistory] = usePersistentState('coin.history', []);
  const [sound, setSound] = usePersistentState('coin.sound', true);
  const [coin, setCoin] = useState({ key: 0, from: 0, to: 0 });
  const [flipping, setFlipping] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = (face) => {
    setTally((t) => {
      const streakCount = t.streakFace === face ? t.streakCount + 1 : 1;
      const beatsLongest = streakCount > t.longest;
      return {
        heads: t.heads + (face === 'H' ? 1 : 0),
        tails: t.tails + (face === 'T' ? 1 : 0),
        streakFace: face,
        streakCount,
        longestFace: beatsLongest ? face : t.longestFace,
        longest: beatsLongest ? streakCount : t.longest,
      };
    });
    setHistory((h) => [face, ...h].slice(0, HISTORY_LIMIT));
    setFlipping(false);
  };

  const onFlip = () => {
    if (flipping) return;
    const face = randomInt(0, 1) === 0 ? 'H' : 'T';
    // Land on the face's resting angle after 4 to 6 full turns, keeping the rotation monotonic.
    const base = coin.to;
    const targetMod = face === 'H' ? 0 : 180;
    const delta = (((targetMod - (base % 360)) % 360) + 360) % 360;
    const to = base + randomInt(4, 6) * 360 + delta;

    if (sound) playCoinFlip();
    if (prefersReducedMotion()) {
      setCoin({ key: coin.key + 1, from: to, to });
      commit(face);
      return;
    }
    setCoin({ key: coin.key + 1, from: base, to });
    setFlipping(true);
    timer.current = setTimeout(() => commit(face), FLIP_MS);
  };

  // Keep a ref so the window listener always calls the latest handler.
  const flipRef = useRef(onFlip);
  flipRef.current = onFlip;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== ' ' || e.repeat) return;
      const t = e.target;
      // Focused controls handle Space themselves (avoids double flips).
      if (t && t !== document.body && t.closest && t.closest('button,input,select,textarea,a,[contenteditable="true"]')) return;
      e.preventDefault();
      flipRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onReset = () => {
    if (flipping) return;
    setTally(DEFAULT_TALLY);
    setHistory([]);
  };

  const total = tally.heads + tally.tails;
  const headsPct = total ? (tally.heads / total) * 100 : 0;
  const tailsPct = total ? (tally.tails / total) * 100 : 0;
  const latest = history[0] ?? null;

  return (
    <div className="stack coin-root">
      <div className="grid-2">
        <Panel
          title="Flip"
          actions={<Toggle checked={sound} onChange={setSound} label="Sound" />}
        >
          <div className="stack coin-body">
            <div className="coin-stage">
              <div
                key={coin.key}
                className={`coin${flipping ? ' is-flipping' : ''}`}
                style={{ '--from': `${coin.from}deg`, '--to': `${coin.to}deg` }}
                role="img"
                aria-label={flipping ? 'Coin flipping' : latest ? `Coin shows ${faceName(latest)}` : 'Coin ready'}
              >
                {EDGE_LAYERS.map((z) => (
                  <div key={z} className="coin-edge" style={{ transform: `translateZ(${z}px)` }} />
                ))}
                <div className="coin-face coin-heads">
                  <span className="coin-letter">H</span>
                </div>
                <div className="coin-face coin-tails">
                  <span className="coin-letter">T</span>
                </div>
              </div>
            </div>

            <div className="coin-readout" aria-live="polite">
              {flipping ? (
                <span className="muted">Flipping</span>
              ) : latest ? (
                <span className="coin-result">{faceName(latest)}</span>
              ) : (
                <span className="muted">Flip the coin</span>
              )}
            </div>

            <Button variant="primary" size="lg" onClick={onFlip} disabled={flipping} className="coin-flip-btn">
              Flip
            </Button>
            <div className="muted coin-hint">Press Space to flip.</div>
          </div>
        </Panel>

        <Panel
          title="Tally"
          actions={
            <Button variant="ghost" size="sm" onClick={onReset} disabled={flipping || (!total && !history.length)}>
              Reset tally
            </Button>
          }
        >
          <div className="stack">
            <div className="grid-3">
              <Stat label="Heads" value={tally.heads} />
              <Stat label="Tails" value={tally.tails} />
              <Stat label="Total flips" value={total} />
            </div>

            <div className="coin-bars">
              <BarRow label="Heads" pct={headsPct} tone="heads" />
              <BarRow label="Tails" pct={tailsPct} tone="tails" />
            </div>

            <div className="grid-2">
              <Stat
                label="Current streak"
                value={tally.streakCount ? `${tally.streakCount} × ${faceName(tally.streakFace)}` : '—'}
              />
              <Stat
                label="Longest streak"
                value={tally.longest ? `${tally.longest} × ${faceName(tally.longestFace)}` : '—'}
              />
            </div>
          </div>
        </Panel>
      </div>

      <Panel title={`Last ${HISTORY_LIMIT} results`} actions={<span className="muted">Newest first</span>}>
        {history.length === 0 ? (
          <EmptyState>No flips yet.</EmptyState>
        ) : (
          <ol className="coin-chips" aria-label="Recent results">
            {history.map((f, i) => (
              <li key={i} className={`coin-chip ${f === 'H' ? 'is-heads' : 'is-tails'}`} title={faceName(f)}>
                {f}
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

function BarRow({ label, pct, tone }) {
  return (
    <div className="coin-bar-row">
      <div className="coin-bar-label">
        <span>{label}</span>
        <span className="muted">{pct.toFixed(1)}%</span>
      </div>
      <div
        className="coin-bar"
        role="progressbar"
        aria-label={`${label} share`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className={`coin-bar-fill is-${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
