import { useEffect, useRef, useState } from 'react';
import { Panel, Segmented, Stat, Toggle, Button, Field } from '../ui/index.jsx';
import { randomInt } from '../../lib/random.js';
import { usePersistentState } from '../../lib/storage.js';
import { playDiceRoll } from '../../lib/audio.js';
import './games.css';

const COUNT_OPTIONS = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }));
const STANDARD_FACES = [1, 2, 3, 4, 5, 6];
const ROLL_MS = 900;
const SCRAMBLE_MS = 70;

// Pip positions on a 3x3 grid (index 0..8, row-major).
const PIP_MAP = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Cube rotation that brings the face showing `value` to the front (viewer side).
const ORIENT = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

const REST = { value: 1, rx: 0, ry: 0, sx: 0, sy: 0 };
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrambleAll = (n) =>
  Array.from({ length: n }, () => Array.from({ length: 6 }, () => randomInt(1, 6)));

function Pips({ value }) {
  const on = PIP_MAP[value] || [];
  return (
    <div className="pd-pips" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`pd-pip ${on.includes(i) ? 'is-on' : ''}`} />
      ))}
    </div>
  );
}

export default function DiceRoller() {
  const [count, setCount] = usePersistentState('dice.count', 2);
  const [sound, setSound] = usePersistentState('dice.sound', true);
  const [dice, setDice] = useState([]);
  const [rolling, setRolling] = useState(false);
  const [rollId, setRollId] = useState(0);
  const [scrambled, setScrambled] = useState(null);
  const [session, setSession] = useState({ rolls: 0, sum: 0, last: null });

  const view = Array.from({ length: count }, (_, i) => dice[i] ?? REST);
  const total = view.reduce((s, d) => s + d.value, 0);

  // Cosmetic face churn while the dice tumble, then settle on the real values.
  useEffect(() => {
    if (!rolling) return undefined;
    setScrambled(scrambleAll(count));
    const churn = setInterval(() => setScrambled(scrambleAll(count)), SCRAMBLE_MS);
    const settle = setTimeout(() => {
      clearInterval(churn);
      setScrambled(null);
      setRolling(false);
    }, ROLL_MS);
    return () => {
      clearInterval(churn);
      clearTimeout(settle);
    };
  }, [rolling, rollId, count]);

  const onRoll = () => {
    if (rolling) return;
    const results = Array.from({ length: count }, () => randomInt(1, 6));
    const sum = results.reduce((s, v) => s + v, 0);
    setSession((s) => ({ rolls: s.rolls + 1, sum: s.sum + sum, last: sum }));
    if (sound) playDiceRoll();

    const next = results.map((value) => {
      const { x, y } = ORIENT[value];
      return {
        value,
        rx: x,
        ry: y,
        sx: x - 360 * randomInt(2, 3),
        sy: y - 360 * randomInt(2, 3),
      };
    });
    setDice(next);
    if (prefersReducedMotion()) return;
    setRollId((id) => id + 1);
    setRolling(true);
  };

  // Keep a ref so the window listener always calls the latest handler.
  const rollRef = useRef(onRoll);
  rollRef.current = onRoll;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.repeat) return;
      const t = e.target;
      // Let focused controls handle their own Space/Enter (avoids double rolls).
      if (t && t !== document.body && t.closest && t.closest('button,input,select,textarea,a,[contenteditable="true"]')) return;
      e.preventDefault();
      rollRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const average = session.rolls ? (session.sum / session.rolls).toFixed(2) : '—';

  return (
    <div className="stack dice-root">
      <Panel
        title="Dice"
        actions={<Toggle checked={sound} onChange={setSound} label="Sound" />}
      >
        <div className="stack dice-body">
          <Field label="Number of dice">
            <Segmented label="Number of dice" options={COUNT_OPTIONS} value={count} onChange={setCount} />
          </Field>

          <div className="dice-stage" aria-live="polite">
            {view.map((d, i) => {
              const faces = rolling && scrambled && scrambled[i] ? scrambled[i] : STANDARD_FACES;
              return (
                <div className="pd-scene" key={i}>
                  <div
                    className={`pd-cube${rolling ? ' is-tumbling' : ''}`}
                    style={{
                      '--rx': `${d.rx}deg`,
                      '--ry': `${d.ry}deg`,
                      '--sx': `${d.sx}deg`,
                      '--sy': `${d.sy}deg`,
                    }}
                    role="img"
                    aria-label={rolling ? 'Die rolling' : `Die ${i + 1} shows ${d.value}`}
                  >
                    {STANDARD_FACES.map((f) => (
                      <div key={f} className={`pd-face pd-face-${f}`}>
                        <Pips value={faces[f - 1]} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="dice-readout">
            {rolling ? (
              <span className="muted">Rolling</span>
            ) : (
              <>
                <div className="dice-values" aria-label="Individual values">
                  {view.map((d, i) => (
                    <span key={i} className="dice-value">
                      {d.value}
                    </span>
                  ))}
                </div>
                <div className="dice-total">
                  <span className="muted">Total</span>
                  <span className="dice-total-value">{total}</span>
                </div>
              </>
            )}
          </div>

          <Button variant="primary" size="lg" onClick={onRoll} disabled={rolling} className="dice-roll-btn">
            Roll
          </Button>
          <div className="muted dice-hint">Press Space or Enter to roll.</div>
        </div>
      </Panel>

      <div className="grid-3">
        <Stat label="Last total" value={session.last ?? '—'} />
        <Stat label="Session average" value={average} />
        <Stat label="Rolls this session" value={session.rolls} />
      </div>
    </div>
  );
}
