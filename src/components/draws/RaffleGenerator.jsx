import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, EmptyState, Field, Input, Panel, Segmented, ShareButton, Textarea, Toggle, useSharedPayload } from '../ui/index.jsx';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { randomInt } from '../../lib/random.js';
import { playDrumroll } from '../../lib/audio.js';
import { fireConfetti } from '../../lib/confetti.js';
import { copyText, downloadText } from '../../lib/export.js';
import './draws.css';

function makeSeed() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
async function sha256(text) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}
function getPool(mode, min, max, names) {
  if (mode === 'Ticket range' && Number.isInteger(min) && Number.isInteger(max) && min <= max && max - min < 1_000_000) return Array.from({ length: max - min + 1 }, (_, index) => min + index);
  return mode === 'Name list' ? names.split(/\r?\n/).map((name) => name.trim()).filter(Boolean) : [];
}
function newDrawRow(pool, available, prize, number, seed) {
  const position = available[randomInt(0, available.length - 1)];
  return { draw: number, prize, winner: String(pool[position]), index: position, seed };
}

export default function RaffleGenerator() {
  const shared = useSharedPayload('raffle-generator');
  const [storedMode, setMode] = usePersistentState('rf.mode', 'Ticket range');
  const [storedMin, setMin] = usePersistentState('rf.min', 1);
  const [storedMax, setMax] = usePersistentState('rf.max', 500);
  const [storedNames, setNames] = usePersistentState('rf.names', '');
  const [storedPrizesText, setStoredPrizesText] = usePersistentState('rf.prizes', 'Grand prize\nSecond prize\nThird prize');
  const [prizesText, setPrizesText] = useState(() => typeof shared?.p === 'string' ? shared.p : storedPrizesText);
  const [allowRepeats, setAllowRepeats] = usePersistentState('rf.repeats', false);
  const [winnersPerPrize, setWinnersPerPrize] = usePersistentState('rf.winnersPerPrize', 1);
  const [mode, setModeLocal] = useState(() => shared?.m === 'Name list' ? shared.m : shared?.m === 'Ticket range' ? shared.m : storedMode);
  const [min, setMinLocal] = useState(() => Number.isInteger(shared?.a) ? shared.a : storedMin);
  const [max, setMaxLocal] = useState(() => Number.isInteger(shared?.b) ? shared.b : storedMax);
  const [names, setNamesLocal] = useState(() => typeof shared?.n === 'string' ? shared.n : storedNames);
  const [poolRevision, setPoolRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [revealed, setRevealed] = useState(null);
  const [log, setLog] = useState([]);
  const [seed, setSeed] = useState('');
  const [commitment, setCommitment] = useState('');
  const [hashError, setHashError] = useState('');
  const [status, setStatus] = useState('');
  const runRef = useRef(false);
  const pres = usePresentation();
  const entries = useMemo(() => getPool(mode, Number(min), Number(max), names), [mode, min, max, names]);
  const prizes = useMemo(() => prizesText.split(/\r?\n/).map((prize) => prize.trim()).filter(Boolean), [prizesText]);
  const validRange = mode !== 'Ticket range' || (Number.isInteger(Number(min)) && Number.isInteger(Number(max)) && Number(min) <= Number(max) && Number(max) - Number(min) + 1 >= 1 && Number(max) - Number(min) + 1 <= 1_000_000);
  const countPerPrize = Math.max(1, Math.min(100, Number(winnersPerPrize) || 1));
  const totalDraws = prizes.length * countPerPrize;
  const availableSlots = totalDraws - log.length;
  const poolKey = useMemo(() => JSON.stringify([mode, mode === 'Ticket range' ? min : names, mode === 'Ticket range' ? max : '']), [mode, min, max, names]);

  useEffect(() => {
    let cancelled = false;
    const currentSeed = makeSeed();
    setSeed(currentSeed);
    setCommitment('');
    setHashError('');
    setLog([]);
    setRevealed(null);
    const currentPool = getPool(mode, Number(min), Number(max), names);
    sha256(currentSeed + '|' + JSON.stringify(currentPool)).then((digest) => {
      if (!cancelled) setCommitment(digest);
    }).catch(() => {
      if (!cancelled) setHashError('SHA-256 is unavailable in this browser context.');
    });
    return () => { cancelled = true; };
  }, [poolKey, poolRevision]);

  const persistMode = (value) => { setModeLocal(value); setMode(value); resetForPoolChange(); };
  const persistMin = (value) => { setMinLocal(value); setMin(Number(value)); resetForPoolChange(); };
  const persistMax = (value) => { setMaxLocal(value); setMax(Number(value)); resetForPoolChange(); };
  const persistNames = (value) => { setNamesLocal(value); setNames(value); resetForPoolChange(); };
  const resetForPoolChange = () => { setLog([]); setRevealed(null); setStatus(''); setPoolRevision((value) => value + 1); };
  const nextPrize = (drawIndex) => prizes[Math.min(prizes.length - 1, Math.floor(drawIndex / countPerPrize))] || 'Unassigned';
  const getAvailable = (existing) => allowRepeats ? entries.map((_, index) => index) : entries.map((_, index) => index).filter((index) => !existing.some((row) => row.index === index));
  const revealOne = async () => {
    if (runRef.current || !entries.length || !availableSlots || !commitment || !validRange || (mode === 'Name list' && !entries.length)) return;
    runRef.current = true;
    setBusy(true);
    setOpening(true);
    setRevealed(null);
    playDrumroll(2);
    await new Promise((resolve) => window.setTimeout(resolve, 2500));
    const available = getAvailable(log);
    if (!available.length) {
      setStatus('No eligible entries remain. Enable repeats or reset the draw.');
      setOpening(false); setBusy(false); runRef.current = false;
      return;
    }
    const row = newDrawRow(entries, available, nextPrize(log.length), log.length + 1, seed);
    setLog((current) => [...current, row]);
    setRevealed(row);
    setOpening(false);
    fireConfetti();
    setBusy(false);
    runRef.current = false;
  };

  const revealAll = async () => {
    if (runRef.current || !entries.length || !availableSlots || !commitment || !validRange) return;
    runRef.current = true;
    setBusy(true);
    let currentLog = [...log];
    const draws = Math.min(availableSlots, allowRepeats ? availableSlots : Math.max(0, entries.length - currentLog.length));
    for (let index = 0; index < draws; index += 1) {
      const available = getAvailable(currentLog);
      if (!available.length) break;
      const row = newDrawRow(entries, available, nextPrize(currentLog.length), currentLog.length + 1, seed);
      currentLog = [...currentLog, row];
    }
    setLog(currentLog);
    setRevealed(currentLog[currentLog.length - 1] || null);
    setBusy(false);
    runRef.current = false;
  };

  const reset = () => {
    setLog([]); setRevealed(null); setStatus(''); setPoolRevision((value) => value + 1);
  };
  const logText = `RAFFLE DRAW LOG\nCommitment: ${commitment}\nSeed: ${seed}\nEligible pool: ${JSON.stringify(entries)}\n\n${log.map((row) => `Draw ${row.draw}\t${row.prize}\t${row.winner}\tentry index ${row.index}\tseed ${row.seed}`).join('\n')}`;
  const shareData = { m: mode, a: min, b: max, ...(names.split(/\r?\n/).filter(Boolean).length <= 100 && names.length <= 10000 ? { n: names } : {}), p: prizesText };
  const exportLog = async () => {
    downloadText('raffle-draw-log.txt', logText);
    const copied = await copyText(logText);
    setStatus(copied ? 'Log downloaded and copied.' : 'Log downloaded. Clipboard copy unavailable.');
  };
  const persistPrizes = (value) => { setPrizesText(value); setStoredPrizesText(value); resetForPoolChange(); };
  const persistWinnersCount = (value) => { const count = Math.max(1, Math.min(100, Number(value) || 1)); setWinnersPerPrize(count); resetForPoolChange(); };
  const pickDisabled = !entries.length || !prizes.length || !availableSlots || !commitment || !validRange || busy || (!allowRepeats && log.length >= entries.length);
  const revealDisabled = pickDisabled || hashError.length > 0;
  return <main className="draw-tool">
    <header className="draw-intro"><div><p className="draw-eyebrow">Every draw leaves a trail</p><h2>Raffle Generator</h2></div><ShareButton toolId="raffle-generator" data={shareData} label="Share setup" /></header>
    <div className="draw-layout">
      <div className="draw-stack">
        <Panel title="Choose your pool">
          <Segmented options={['Ticket range', 'Name list']} value={mode} onChange={persistMode} label="Entry type" />
          {mode === 'Ticket range' ? <div className="draw-inline" style={{ marginTop: '.85rem' }}><Field label="Minimum ticket" htmlFor="rf-min"><Input id="rf-min" type="number" value={min} onChange={(event) => persistMin(event.target.value)} /></Field><Field label="Maximum ticket" htmlFor="rf-max"><Input id="rf-max" type="number" value={max} onChange={(event) => persistMax(event.target.value)} /></Field></div> : <Field label="Names · one per line" htmlFor="rf-names"><Textarea id="rf-names" rows={8} value={names} onChange={(event) => persistNames(event.target.value)} placeholder="Alex\nSam\nJordan" /></Field>}
          {mode === 'Ticket range' && <p className="field-hint">Up to 1,000,000 tickets. Current eligible pool: {entries.length.toLocaleString()}.</p>}
          {!validRange && <p className="draw-error" role="alert">Enter a valid range with minimum ≤ maximum and no more than 1,000,000 tickets.</p>}
          <div className="draw-checks"><Toggle checked={allowRepeats} onChange={setAllowRepeats} label="Allow repeats" /></div>
        </Panel>
        <PresentationPreview
          summary={`${entries.length.toLocaleString()} ${mode === 'Name list' ? 'names' : 'tickets'} · ${totalDraws} draws`}
          canPresent={entries.length > 0 && validRange}
          onPresent={pres.start}
        >
          {mode === 'Name list' ? (
            <PreviewList items={entries.slice(0, 500).map((name, index) => ({ key: `${index}-${name}`, primary: name }))} empty="No names yet." />
          ) : (
            <p className="muted">Tickets {Number(min).toLocaleString()} to {Number(max).toLocaleString()}</p>
          )}
        </PresentationPreview>
        <Panel title="Prizes & reveal">
          <Field label="Prizes · one per line" htmlFor="rf-prizes"><Textarea id="rf-prizes" rows={5} value={prizesText} onChange={(event) => persistPrizes(event.target.value)} placeholder="Grand prize\nSecond prize" /></Field>
          <Field label="Winners per prize" htmlFor="rf-count"><Input id="rf-count" type="number" min="1" max="100" value={winnersPerPrize} onChange={(event) => persistWinnersCount(event.target.value)} /></Field>
          {prizes.length === 0 && <p className="draw-error">Add at least one prize to draw.</p>}
          <div className={`draw-stage ${opening ? '' : 'is-open'}`} aria-live="polite">
            {revealed ? <div className="draw-stage-winner"><span>{revealed.prize}</span><strong>{revealed.winner}</strong><small>Entry index {revealed.index}</small></div> : <div className="draw-stage-winner"><span>{opening ? 'The draw is underway' : 'The stage is set'}</span><strong>{opening ? 'Drawing…' : 'Ready when you are'}</strong></div>}
            <div className="draw-curtain" aria-hidden="true"><span /><span /></div>
          </div>
          <div className="draw-toolbar"><div className="draw-inline"><Button variant="primary" onClick={revealOne} disabled={revealDisabled}>{busy ? 'Drawing…' : 'Reveal next'}</Button><Button onClick={revealAll} disabled={revealDisabled}>Reveal all</Button><Button variant="ghost" onClick={reset} disabled={busy || !log.length}>Reset</Button></div><span className="muted">{Math.max(0, availableSlots)} draws left</span></div>
          {status && <p className="field-hint" role="status">{status}</p>}
        </Panel>
      </div>
      <div className="draw-stack">
        <Panel title="Verifiable draw log" actions={log.length > 0 && <Button size="sm" onClick={exportLog}>Download & copy</Button>}>
          <div className="draw-verify"><strong>Commitment</strong><br />{commitment ? commitment : 'Calculating SHA-256…'}{hashError && <span className="draw-error">{hashError}</span>}<p style={{ margin: '.5rem 0 0' }}>At the start of this pool, a random 32-byte seed is committed as SHA-256(seed + '|' + JSON.stringify(eligible pool)). Recompute it with the revealed seed and the exact ordered pool shown in the exported log.</p></div>
          {!log.length ? <EmptyState>Each reveal records the prize, winner, entry index, and seed.</EmptyState> : <div className="draw-table-wrap"><table className="draw-table"><thead><tr><th>#</th><th>Prize</th><th>Winner</th><th>Index</th><th>Seed</th></tr></thead><tbody>{log.map((row) => <tr key={row.draw}><td>{row.draw}</td><td>{row.prize}</td><td>{row.winner}</td><td>{row.index}</td><td className="mono draw-seed">{row.seed}</td></tr>)}</tbody></table></div>}
        </Panel>
        <Panel title="Draw integrity"><div className="draw-stack"><p className="muted">Seed for this pool</p><code className="mono" style={{ overflowWrap: 'anywhere' }}>{seed || 'Generating seed…'}</code><p className="muted">The commitment changes when the eligible pool changes. Reset removes revealed results but preserves the current pool commitment.</p><p className="muted">The log contains the ordered eligible pool so the commitment can be independently reproduced.</p></div></Panel>
      </div>
    </div>
    <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Raffle Generator">
      <div className="draw-tool flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-6 pt-14 text-center">
        <div className={`draw-stage draw-stage-full ${opening ? '' : 'is-open'}`} aria-live="polite">
          {revealed ? <div className="draw-stage-winner"><span>{revealed.prize}</span><strong>{revealed.winner}</strong><small>Entry index {revealed.index}</small></div> : <div className="draw-stage-winner"><span>{opening ? 'The draw is underway' : 'The stage is set'}</span><strong>{opening ? 'Drawing…' : 'Ready when you are'}</strong></div>}
          <div className="draw-curtain" aria-hidden="true"><span /><span /></div>
        </div>
        {status && <p className="text-slate-400" role="status">{status}</p>}
        <button
          type="button"
          onClick={revealOne}
          disabled={revealDisabled}
          className="rounded-full bg-[var(--accent)] px-12 py-5 text-2xl font-black tracking-widest text-[var(--accent-ink)] shadow-[0_0_60px_-10px_var(--accent)] transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
        >
          {busy ? 'DRAWING…' : 'REVEAL NEXT'}
        </button>
        <p className="text-sm text-slate-400">{Math.max(0, availableSlots)} draws left</p>
      </div>
    </PresentationOverlay>
  </main>;
}
