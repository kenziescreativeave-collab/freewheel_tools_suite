import { useCallback, useEffect, useRef, useState } from 'react';
import { usePersistentState } from '../../lib/storage.js';
import { randomInt } from '../../lib/random.js';
import { copyText } from '../../lib/export.js';
import { Button, EmptyState, Panel, Segmented, ShareButton, useSharedPayload } from '../ui/index.jsx';
import { GEN1_FALLBACK } from '../../data/pokemonFallback.js';
import './pokemon-minecraft.css';

const TOOL_ID = 'random-pokemon-generator';
const MAX_ID = 1025;
const OFFLINE_MAX_ID = 151; // offline fallback covers Generation 1 only
const TEAM_SIZE = 6;
const TIMEOUT_MS = 6000;
const API = 'https://pokeapi.co/api/v2/pokemon/';
const STAT_MAX = 255;

const MODES = [
  { value: 'single', label: 'Single' },
  { value: 'team', label: 'Team of six' },
];

const STAT_ORDER = [
  ['hp', 'HP'],
  ['attack', 'Attack'],
  ['defense', 'Defense'],
  ['special-attack', 'Sp. Atk'],
  ['special-defense', 'Sp. Def'],
  ['speed', 'Speed'],
];

const TYPE_COLORS = {
  normal: '#a8a77a',
  fire: '#ee8130',
  water: '#6390f0',
  electric: '#f7d02c',
  grass: '#7ac74c',
  ice: '#96d9d6',
  fighting: '#c22e28',
  poison: '#a33ea1',
  ground: '#e2bf65',
  flying: '#a98ff3',
  psychic: '#f95587',
  bug: '#a6b91a',
  rock: '#b6a136',
  ghost: '#735797',
  dragon: '#6f35fc',
  dark: '#705746',
  steel: '#b7b7ce',
  fairy: '#d685ad',
};

/** Readable label color for a type chip, chosen by background luminance. */
function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#15171c' : '#ffffff';
}
const TYPE_INK = Object.fromEntries(Object.entries(TYPE_COLORS).map(([k, v]) => [k, inkFor(v)]));

const pad4 = (n) => String(n).padStart(4, '0');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const NAME_OVERRIDES = {
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  'mr-mime': 'Mr. Mime',
  farfetchd: "Farfetch'd",
  'porygon-z': 'Porygon-Z',
  'ho-oh': 'Ho-Oh',
};
function displayName(raw) {
  if (NAME_OVERRIDES[raw]) return NAME_OVERRIDES[raw];
  return raw.split('-').map(cap).join(' ');
}

function normalize(json) {
  const stats = {};
  json.stats.forEach((s) => {
    stats[s.stat.name] = s.base_stat;
  });
  const types = [...json.types]
    .sort((a, b) => a.slot - b.slot)
    .map((t) => t.type.name)
    .filter((t) => TYPE_COLORS[t]);
  const sprite = json.sprites?.other?.['official-artwork']?.front_default || json.sprites?.front_default || null;
  return {
    id: json.id,
    name: displayName(json.name),
    types,
    height: json.height / 10,
    weight: json.weight / 10,
    stats,
    sprite,
    offline: false,
  };
}

async function fetchLive(id, controllers) {
  const ctrl = new AbortController();
  controllers.add(ctrl);
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API + id, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return normalize(await res.json());
  } finally {
    clearTimeout(timer);
    controllers.delete(ctrl);
  }
}

function offlineData(id) {
  const f = GEN1_FALLBACK.find((p) => p.id === id);
  if (!f) return null;
  return { id, name: f.name, types: f.types, height: null, weight: null, stats: null, sprite: null, offline: true };
}

/** Resolves one id to a stored entry. Falls back to built-in data when offline or on failure. */
async function loadOne(id, controllers) {
  if (navigator.onLine === false) return { id, status: 'offline', data: offlineData(id) };
  try {
    return { id, status: 'live', data: await fetchLive(id, controllers) };
  } catch {
    const data = offlineData(id);
    return { id, status: data ? 'offline' : 'error', data };
  }
}

/** Distinct random ids in [1, max]. */
function pickIds(count, max) {
  const ids = new Set();
  while (ids.size < Math.min(count, max)) ids.add(randomInt(1, max));
  return [...ids];
}

function summarize(entries) {
  return entries
    .map((e) => {
      const head = `#${pad4(e.id)} ${e.data ? e.data.name : 'Unavailable'}${
        e.data?.types?.length ? ` (${e.data.types.map(cap).join('/')})` : ''
      }`;
      if (!e.data?.stats) return head;
      const stats = STAT_ORDER.map(([k, label]) => `${label} ${e.data.stats[k]}`).join(', ');
      return `${head}\n  ${stats}`;
    })
    .join('\n');
}

function PokemonCard({ entry, favorite, onFavorite, onRetry }) {
  const { id, status, data } = entry;
  const loading = status === 'loading';
  const canRetry = !loading && (status === 'error' || status === 'offline');
  const primary = data?.types?.[0];
  const secondary = data?.types?.[1];
  const style = {
    '--pk-a': TYPE_COLORS[primary] || 'var(--accent)',
    '--pk-b': TYPE_COLORS[secondary] || TYPE_COLORS[primary] || 'var(--accent-2)',
  };

  return (
    <article className="pk-card" style={style} aria-busy={loading}>
      <header className="pk-card-head">
        <span className="pk-id">#{pad4(id)}</span>
        {data?.offline && <span className="badge">Offline mode</span>}
        <button
          type="button"
          className={`pk-star ${favorite ? 'is-on' : ''}`}
          aria-pressed={favorite}
          aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
          title={favorite ? 'Remove from favorites' : 'Add to favorites'}
          onClick={() => onFavorite(id)}
          disabled={loading}
        >
          ★
        </button>
      </header>

      <div className="pk-art">
        {loading ? (
          <span className="pk-pulse" aria-hidden="true" />
        ) : data?.sprite ? (
          <img src={data.sprite} alt={`${data.name} official artwork`} loading="lazy" />
        ) : (
          <span className="pk-art-number" aria-hidden="true">
            {pad4(id)}
          </span>
        )}
      </div>

      <h3 className="pk-name">{loading ? 'Loading…' : data?.name || 'Unknown'}</h3>

      {!loading && data?.types?.length > 0 && (
        <div className="pk-types">
          {data.types.map((t) => (
            <span key={t} className="pk-type" style={{ background: TYPE_COLORS[t], color: TYPE_INK[t] }}>
              {cap(t)}
            </span>
          ))}
        </div>
      )}

      {!loading && data && (
        <dl className="pk-meta">
          <div>
            <dt>Height</dt>
            <dd>{data.height == null ? 'Unavailable offline' : `${data.height.toFixed(1)} m`}</dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd>{data.weight == null ? 'Unavailable offline' : `${data.weight.toFixed(1)} kg`}</dd>
          </div>
        </dl>
      )}

      {!loading && data?.stats && (
        <ul className="pk-stats">
          {STAT_ORDER.map(([key, label]) => {
            const v = data.stats[key] ?? 0;
            return (
              <li key={key} className="pk-stat">
                <span className="pk-stat-label">{label}</span>
                <span className="pk-stat-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={STAT_MAX} aria-valuenow={v}>
                  <span style={{ width: `${Math.min(100, (v / STAT_MAX) * 100)}%` }} />
                </span>
                <span className="pk-stat-value">{v}</span>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && data?.offline && <p className="pk-unavail">Stats unavailable offline</p>}
      {!loading && !data && (
        <p className="pk-unavail">{status === 'offline' ? 'Unavailable offline' : 'Could not load this Pokémon'}</p>
      )}

      {canRetry && (
        <div className="pk-card-foot">
          <Button size="sm" variant="ghost" onClick={() => onRetry(id)}>
            {status === 'offline' ? 'Retry online' : 'Retry'}
          </Button>
        </div>
      )}
    </article>
  );
}

export default function PokemonGenerator() {
  const [mode, setMode] = usePersistentState('pk.mode', 'single');
  const [lastTeam, setLastTeam] = usePersistentState('pk.lastTeam', []);
  const [favorites, setFavorites] = usePersistentState('pk.favorites', {});
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [copyState, setCopyState] = useState('');
  const shared = useSharedPayload(TOOL_ID);

  const genRef = useRef(0);
  const controllersRef = useRef(new Set());
  const copyTimer = useRef(null);

  // Abort in-flight requests on unmount.
  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((c) => c.abort());
      controllers.clear();
      clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // A reload mid-fetch leaves 'loading' entries behind; mark them as failed so they can be retried.
  useEffect(() => {
    setLastTeam((prev) =>
      prev.some((e) => e.status === 'loading') ? prev.map((e) => (e.status === 'loading' ? { ...e, status: 'error' } : e)) : prev,
    );
  }, [setLastTeam]);

  const loadIds = useCallback(
    (ids) => {
      controllersRef.current.forEach((c) => c.abort());
      controllersRef.current.clear();
      const gen = ++genRef.current;
      setLastTeam(ids.map((id) => ({ id, status: 'loading', data: null })));
      ids.forEach(async (id) => {
        const entry = await loadOne(id, controllersRef.current);
        if (gen !== genRef.current) return;
        setLastTeam((prev) => prev.map((e) => (e.id === id ? entry : e)));
      });
    },
    [setLastTeam],
  );

  const retry = (id) => {
    const gen = genRef.current;
    setLastTeam((prev) => prev.map((e) => (e.id === id ? { ...e, status: 'loading' } : e)));
    loadOne(id, controllersRef.current).then((entry) => {
      if (gen !== genRef.current) return;
      setLastTeam((prev) => prev.map((e) => (e.id === id ? entry : e)));
    });
  };

  // Hydrate from a share link on mount.
  useEffect(() => {
    if (!shared || !Array.isArray(shared.t)) return;
    const ids = shared.t
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_ID)
      .slice(0, TEAM_SIZE);
    if (!ids.length) return;
    setMode(shared.m === 'team' ? 'team' : 'single');
    loadIds(ids);
  }, [shared, loadIds, setMode]);

  const generate = () => {
    const max = navigator.onLine === false ? OFFLINE_MAX_ID : MAX_ID;
    loadIds(pickIds(mode === 'team' ? TEAM_SIZE : 1, max));
  };

  const toggleFavorite = useCallback(
    (id) =>
      setFavorites((prev) => {
        const next = { ...prev };
        if (next[id]) delete next[id];
        else next[id] = true;
        return next;
      }),
    [setFavorites],
  );

  const copySummary = async () => {
    const ok = await copyText(summarize(lastTeam));
    setCopyState(ok ? 'Copied' : 'Copy failed');
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState(''), 2000);
  };

  const showOfflineNotice = !online || lastTeam.some((e) => e.status === 'offline');

  return (
    <div className="stack pk-root">
      <div className="pk-toolbar">
        <Segmented label="Generation mode" options={MODES} value={mode} onChange={setMode} />
        <div className="row pk-actions">
          <Button variant="primary" size="lg" onClick={generate}>
            Generate
          </Button>
          <Button variant="ghost" onClick={copySummary} disabled={!lastTeam.length}>
            {copyState || 'Copy summary'}
          </Button>
          <ShareButton toolId={TOOL_ID} data={{ m: mode, t: lastTeam.map((e) => e.id) }} disabled={!lastTeam.length} />
        </div>
      </div>

      {showOfflineNotice && (
        <div className="pk-notice" role="status">
          <strong>Offline data.</strong> Showing built-in Generation 1 data. Stats, sprites, and Pokémon beyond #151 need a connection.
        </div>
      )}

      {lastTeam.length === 0 ? (
        <EmptyState>Press Generate to roll a Pokémon.</EmptyState>
      ) : (
        <Panel className="pk-panel">
          <div className={`pk-grid ${lastTeam.length === 1 ? 'is-single' : ''}`}>
            {lastTeam.map((entry) => (
              <PokemonCard
                key={entry.id}
                entry={entry}
                favorite={!!favorites[entry.id]}
                onFavorite={toggleFavorite}
                onRetry={retry}
              />
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
