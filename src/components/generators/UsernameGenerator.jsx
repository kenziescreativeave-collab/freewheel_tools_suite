import { useMemo, useState } from 'react';
import { EmptyState, Field, Input, Panel } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { pickOne, randomFloat, randomInt } from '../../lib/random.js';
import { USERNAME_BANKS, USERNAME_STYLES } from '../../data/usernameWords.js';
import { ChipToggles, CountSelect, FavoritesPanel, GenerateActions, ResultList } from './GeneratorKit.jsx';
import './generators.css';

const LIMIT_MIN = 3;
const LIMIT_MAX = 24;
const SEED_MAX = 16;

const clamp = (n) => Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, Number(n) || LIMIT_MIN));
const sanitizeSeed = (raw) => raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, SEED_MAX);

function applyCase(part, casing) {
  if (casing === 'pascal' && /^[a-z]/.test(part)) return part[0].toUpperCase() + part.slice(1);
  return part;
}

function buildUsername(style, seed) {
  const bank = USERNAME_BANKS[style];
  const core = seed && randomFloat() < 0.6 ? seed : pickOne(bank.words);

  let parts;
  switch (randomInt(0, 3)) {
    case 0:
      parts = [pickOne(bank.prefixes), core];
      break;
    case 1:
      parts = [core, pickOne(bank.suffixes)];
      break;
    case 2:
      parts = [core, pickOne(bank.words)];
      break;
    default:
      parts = [pickOne(bank.prefixes), core, pickOne(bank.suffixes)];
  }
  parts = parts.map((p) => applyCase(p, bank.casing));

  const separator = pickOne(['', '', '_', '.', 'digits']);
  if (separator === 'digits') {
    const digitCount = randomInt(1, 4);
    return parts.join('') + String(randomInt(0, 10 ** digitCount - 1));
  }
  return parts.join(separator);
}

function generateUsernames({ styles, seed, min, max, count }) {
  const out = [];
  const seen = new Set();
  const maxTries = count * 400;
  for (let t = 0; t < maxTries && out.length < count; t++) {
    const candidate = buildUsername(pickOne(styles), seed);
    if (candidate.length < min || candidate.length > max) continue;
    const key = candidate.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(candidate);
  }
  return out;
}

const lengthTag = (u) => (
  <span className="gen-tag" aria-label={`${u.length} characters`}>
    {u.length} chars
  </span>
);

export default function UsernameGenerator() {
  const [seedInput, setSeedInput] = useState('');
  const [styles, setStyles] = usePersistentState('un.styles', USERNAME_STYLES);
  const [min, setMin] = usePersistentState('un.min', 4);
  const [max, setMax] = usePersistentState('un.max', 16);
  const [count, setCount] = usePersistentState('un.count', 10);
  const [favorites, setFavorites] = usePersistentState('un.favorites', []);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState('');

  const activeStyles = useMemo(() => {
    const valid = styles.filter((s) => USERNAME_STYLES.includes(s));
    return valid.length ? valid : USERNAME_STYLES;
  }, [styles]);

  const lo = clamp(min);
  const hi = Math.max(lo, clamp(max));

  const setMinSafe = (v) => {
    setMin(v);
    if (v > hi) setMax(v);
  };
  const setMaxSafe = (v) => {
    setMax(v);
    if (v < lo) setMin(v);
  };

  const generate = () => {
    const list = generateUsernames({
      styles: activeStyles,
      seed: sanitizeSeed(seedInput),
      min: lo,
      max: hi,
      count,
    });
    setResults(list);
    setNote(
      list.length < count
        ? `Only ${list.length} of ${count} usernames fit the length filter. Widen the range or add a keyword.`
        : '',
    );
  };

  const toggleFavorite = (u) => setFavorites((prev) => (prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]));

  return (
    <div className="stack">
      <Panel title="Settings">
        <div className="grid-2">
          <Field label="Keyword (optional)" hint={`Blended into outputs. Letters and digits only, up to ${SEED_MAX}.`} htmlFor="un-seed">
            <Input
              id="un-seed"
              value={seedInput}
              maxLength={SEED_MAX}
              placeholder="e.g. nova"
              onChange={(e) => setSeedInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') generate();
              }}
            />
          </Field>
          <Field label="Count">
            <CountSelect value={count} onChange={setCount} />
          </Field>
        </div>

        <Field label="Styles" hint="Pick one or more. Each style brings its own prefixes, suffixes and words.">
          <ChipToggles label="Username styles" options={USERNAME_STYLES} selected={activeStyles} onChange={setStyles} />
        </Field>

        <Field
          label="Length filter"
          hint="Local length check only. Availability on each platform must be checked separately."
        >
          <div className="gen-range-group">
            <label className="gen-range">
              <span>
                Min length <strong>{lo}</strong>
              </span>
              <input
                type="range"
                min={LIMIT_MIN}
                max={LIMIT_MAX}
                step={1}
                value={lo}
                aria-label="Minimum length"
                onChange={(e) => setMinSafe(Number(e.target.value))}
              />
            </label>
            <label className="gen-range">
              <span>
                Max length <strong>{hi}</strong>
              </span>
              <input
                type="range"
                min={LIMIT_MIN}
                max={LIMIT_MAX}
                step={1}
                value={hi}
                aria-label="Maximum length"
                onChange={(e) => setMaxSafe(Number(e.target.value))}
              />
            </label>
          </div>
        </Field>
      </Panel>

      <Panel
        title={results.length ? `Usernames (${results.length})` : 'Usernames'}
        actions={<GenerateActions onGenerate={generate} />}
      >
        {results.length ? (
          <ResultList items={results} favorites={favorites} onToggleFavorite={toggleFavorite} renderMeta={lengthTag} />
        ) : (
          <EmptyState>Press Generate to create usernames.</EmptyState>
        )}
        {note && <p className="gen-note">{note}</p>}
      </Panel>

      <FavoritesPanel
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        onClear={() => setFavorites([])}
        renderMeta={lengthTag}
      />
    </div>
  );
}
