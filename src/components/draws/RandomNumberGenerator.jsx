import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, EmptyState, Field, Input, Panel, Segmented, ShareButton, Toggle, useSharedPayload } from '../ui/index.jsx';
import { copyText, downloadText } from '../../lib/export.js';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import { randomInt, randomUint32, pickMany } from '../../lib/random.js';
import { usePersistentState } from '../../lib/storage.js';
import './ss-rng.css';

const TOOL_ID = 'random-number-generator';
const MAX_QTY = 1000;
const MAX_ABS = 1e12; // keeps sums exact in double precision
const MAX_SPAN = 4294967296; // randomInt is 32-bit based
const POOL_LIMIT = 100000;
const HISTORY_MAX = 20;
const LARGE_QTY = 10;
const SORT_OPTIONS = [
  { value: 'draw', label: 'Draw order' },
  { value: 'asc', label: 'Ascending' },
  { value: 'desc', label: 'Descending' },
];
const SORT_KEYS = SORT_OPTIONS.map((o) => o.value);
const DEFAULTS = { min: '1', max: '100', quantity: '5', allowRepeats: false, sortOrder: 'draw' };

function parseInteger(text) {
  const t = String(text ?? '').trim();
  if (!/^-?\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) && Math.abs(n) <= MAX_ABS ? n : null;
}

function validate(form) {
  const min = parseInteger(form.min);
  const max = parseInteger(form.max);
  const quantity = parseInteger(form.quantity);
  if (min === null || max === null) return { error: 'Min and max must be whole numbers, up to 1,000,000,000,000.' };
  if (min > max) return { error: 'Min must be less than or equal to max.' };
  const span = max - min + 1;
  if (span > MAX_SPAN) return { error: 'The range is too large. Keep max minus min below 4,294,967,296.' };
  if (quantity === null || quantity < 1 || quantity > MAX_QTY) {
    return { error: `Quantity must be a whole number from 1 to ${MAX_QTY}.` };
  }
  if (!form.allowRepeats && span < quantity) {
    return { error: `Only ${span.toLocaleString()} distinct values exist. Lower the quantity or allow repeats.` };
  }
  return { error: '', min, max, quantity };
}

function drawNumbers({ min, max, quantity, allowRepeats }) {
  if (allowRepeats) return Array.from({ length: quantity }, () => randomInt(min, max));
  const span = max - min + 1;
  if (span <= POOL_LIMIT) {
    const pool = Array.from({ length: span }, (_, i) => min + i);
    return pickMany(pool, quantity);
  }
  const seen = new Set();
  while (seen.size < quantity) seen.add(randomInt(min, max));
  return [...seen];
}

function sortNumbers(nums, order) {
  if (order === 'asc') return [...nums].sort((a, b) => a - b);
  if (order === 'desc') return [...nums].sort((a, b) => b - a);
  return nums;
}

function computeStats(nums) {
  const count = nums.length;
  const sum = nums.reduce((s, n) => s + n, 0);
  let min = nums[0];
  let max = nums[0];
  for (const n of nums) {
    if (n < min) min = n;
    if (n > max) max = n;
  }
  return { count, sum, mean: sum / count, min, max };
}

const fmt = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function describeRun(run) {
  const sort = SORT_OPTIONS.find((o) => o.value === run.s)?.label ?? 'Draw order';
  return `${run.a.toLocaleString()} to ${run.b.toLocaleString()} · ${run.q} ${run.q === 1 ? 'number' : 'numbers'} · ${
    run.r ? 'repeats allowed' : 'no repeats'
  } · ${sort}`;
}

function formFromRun(run) {
  return {
    min: String(run.a),
    max: String(run.b),
    quantity: String(run.q),
    allowRepeats: !!run.r,
    sortOrder: SORT_KEYS.includes(run.s) ? run.s : DEFAULTS.sortOrder,
  };
}

export default function RandomNumberGenerator() {
  const shared = useSharedPayload(TOOL_ID);
  const [stored, setSettings] = usePersistentState('rng.settings', DEFAULTS);
  const [history, setHistory] = usePersistentState('rng.history', []);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef(null);
  const pres = usePresentation();

  const settings = { ...DEFAULTS, ...(stored || {}) };
  const historyList = Array.isArray(history) ? history : [];

  // Share links hydrate the settings once, on mount.
  useEffect(() => {
    if (!shared || typeof shared !== 'object') return;
    setSettings(
      formFromRun({
        a: shared.a ?? DEFAULTS.min,
        b: shared.b ?? DEFAULTS.max,
        q: shared.q ?? DEFAULTS.quantity,
        r: shared.r,
        s: shared.s,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch) => setSettings((prev) => ({ ...DEFAULTS, ...(prev || {}), ...patch }));

  const check = useMemo(() => validate(settings), [settings]);
  const shareData = {
    a: parseInteger(settings.min),
    b: parseInteger(settings.max),
    q: parseInteger(settings.quantity),
    r: !!settings.allowRepeats,
    s: settings.sortOrder,
  };

  const stats = useMemo(() => (result && result.numbers.length ? computeStats(result.numbers) : null), [result]);
  const large = !!result && result.numbers.length <= LARGE_QTY;

  const flash = (msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 2000);
  };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const onGenerate = () => {
    const v = validate(settings);
    if (v.error) {
      setError(v.error);
      return;
    }
    setError('');
    const numbers = sortNumbers(
      drawNumbers({ min: v.min, max: v.max, quantity: v.quantity, allowRepeats: !!settings.allowRepeats }),
      settings.sortOrder,
    );
    const run = {
      id: `${Date.now()}-${randomUint32().toString(36)}`,
      at: Date.now(),
      a: v.min,
      b: v.max,
      q: v.quantity,
      r: !!settings.allowRepeats,
      s: settings.sortOrder,
      numbers,
    };
    setResult(run);
    setHistory((prev) => [run, ...(Array.isArray(prev) ? prev : [])].slice(0, HISTORY_MAX));
  };

  const restore = (run) => {
    setSettings(formFromRun(run));
    setResult(run);
    setError('');
  };

  const copyResults = async () => {
    const ok = await copyText(result.numbers.join(', '));
    flash(ok ? 'Copied to clipboard' : 'Copy failed');
  };

  const download = () => {
    downloadText('random-numbers.txt', result.numbers.join('\n') + '\n');
  };

  return (
    <div className="stack">
      <Panel title="Settings" actions={<ShareButton toolId={TOOL_ID} data={shareData} disabled={!!check.error} />}>
        <div className="grid-3">
          <Field label="Min" htmlFor="rng-min">
            <Input id="rng-min" type="number" step="1" value={settings.min} onChange={(e) => update({ min: e.target.value })} />
          </Field>
          <Field label="Max" htmlFor="rng-max">
            <Input id="rng-max" type="number" step="1" value={settings.max} onChange={(e) => update({ max: e.target.value })} />
          </Field>
          <Field label={`Quantity (1 to ${MAX_QTY})`} htmlFor="rng-qty">
            <Input
              id="rng-qty"
              type="number"
              step="1"
              min="1"
              max={MAX_QTY}
              value={settings.quantity}
              onChange={(e) => update({ quantity: e.target.value })}
            />
          </Field>
        </div>

        <div className="rng-controls">
          <Toggle checked={!!settings.allowRepeats} onChange={(v) => update({ allowRepeats: v })} label="Allow repeats" />
          <div className="field" style={{ marginBottom: 0 }}>
            <span className="field-label" id="rng-sort-label">
              Sort order
            </span>
            <Segmented
              label="Sort order"
              options={SORT_OPTIONS}
              value={settings.sortOrder}
              onChange={(v) => update({ sortOrder: v })}
            />
          </div>
        </div>

        {error && (
          <p className="rng-error" role="alert">
            {error}
          </p>
        )}
        <div className="row" style={{ marginTop: 16 }}>
          <Button variant="primary" size="lg" onClick={onGenerate}>
            Generate
          </Button>
          {notice && (
            <span className="muted" role="status">
              {notice}
            </span>
          )}
        </div>
      </Panel>

      <PresentationPreview
        summary={check.error ? 'Fix the settings above to present' : `${check.quantity} numbers · ${check.min.toLocaleString()} to ${check.max.toLocaleString()}`}
        canPresent={!check.error}
        onPresent={pres.start}
      >
        <PreviewList
          items={
            check.error
              ? []
              : [
                  { key: 'range', primary: 'Range', secondary: `${check.min.toLocaleString()} to ${check.max.toLocaleString()}` },
                  { key: 'qty', primary: 'Quantity', badge: check.quantity },
                  { key: 'repeats', primary: settings.allowRepeats ? 'Repeats allowed' : 'No repeats' },
                  { key: 'sort', primary: 'Sort', secondary: SORT_OPTIONS.find((o) => o.value === settings.sortOrder)?.label },
                ]
          }
          empty="Settings are invalid."
        />
      </PresentationPreview>

      <Panel
        title="Results"
        actions={
          result && (
            <>
              <Button size="sm" onClick={copyResults}>
                Copy
              </Button>
              <Button size="sm" onClick={download}>
                Download .txt
              </Button>
            </>
          )
        }
      >
        {!result && <EmptyState>Set a range and press Generate.</EmptyState>}
        {result && stats && (
          <>
            <div className="rng-stats">
              <div className="stat">
                <div className="stat-value">{fmt(stats.count)}</div>
                <div className="stat-label">Count</div>
              </div>
              <div className="stat">
                <div className="stat-value">{fmt(stats.sum)}</div>
                <div className="stat-label">Sum</div>
              </div>
              <div className="stat">
                <div className="stat-value">{fmt(stats.mean)}</div>
                <div className="stat-label">Mean</div>
              </div>
              <div className="stat">
                <div className="stat-value">{fmt(stats.min)}</div>
                <div className="stat-label">Min</div>
              </div>
              <div className="stat">
                <div className="stat-value">{fmt(stats.max)}</div>
                <div className="stat-label">Max</div>
              </div>
            </div>
            <div className={`rng-chips ${large ? 'is-large' : ''}`} aria-label="Drawn numbers">
              {result.numbers.map((n, i) => (
                <span key={i} className="rng-chip">
                  {n}
                </span>
              ))}
            </div>
          </>
        )}
      </Panel>

      <Panel
        title="History"
        actions={
          historyList.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setHistory([])}>
              Clear history
            </Button>
          )
        }
      >
        {historyList.length === 0 && <EmptyState>Past runs appear here, up to the last {HISTORY_MAX}.</EmptyState>}
        {historyList.length > 0 && (
          <ul className="rng-history" aria-label="Generation history">
            {historyList.map((run) => (
              <li key={run.id} className="rng-history-row">
                <div className="rng-history-meta">
                  <div className="rng-history-title">{new Date(run.at).toLocaleString()}</div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {describeRun(run)}
                  </div>
                  <div className="rng-history-preview">{run.numbers.slice(0, 12).join(', ')}{run.numbers.length > 12 ? ', …' : ''}</div>
                </div>
                <Button size="sm" onClick={() => restore(run)}>
                  Load
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Random Number Generator">
        <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-8 pt-14 text-center">
          <div className="flex max-h-[62vh] w-full flex-wrap items-center justify-center gap-x-8 gap-y-4 overflow-y-auto px-4 font-black tabular-nums text-white" aria-live="polite">
            {result ? (
              result.numbers.map((n, i) => (
                <span key={i} className={large ? 'text-[clamp(5rem,18vw,15rem)] leading-none' : 'text-[clamp(2rem,6vw,5rem)] leading-tight'}>
                  {n}
                </span>
              ))
            ) : (
              <span className="text-2xl font-semibold text-slate-400">Press GENERATE</span>
            )}
          </div>
          {error && <p role="alert" className="text-lg text-rose-300">{error}</p>}
          <button
            type="button"
            onClick={onGenerate}
            className="rounded-full bg-[var(--accent)] px-12 py-5 text-2xl font-black tracking-widest text-[var(--accent-ink)] shadow-[0_0_60px_-10px_var(--accent)] transition hover:scale-105"
          >
            GENERATE
          </button>
        </div>
      </PresentationOverlay>
    </div>
  );
}
