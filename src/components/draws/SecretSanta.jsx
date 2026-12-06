import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, EmptyState, Field, Panel, Select, Textarea, Toggle, useSharedPayload } from '../ui/index.jsx';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import { copyText } from '../../lib/export.js';
import { shuffle, randomInt } from '../../lib/random.js';
import { usePersistentState } from '../../lib/storage.js';
import { buildShareUrl } from '../../lib/share.js';
import { playDrumroll } from '../../lib/audio.js';
import { fireConfetti } from '../../lib/confetti.js';
import './ss-rng.css';

const TOOL_ID = 'secret-santa-generator';
const MIN_PEOPLE = 3;
const MAX_ATTEMPTS = 2000;
const NODE_BUDGET = 1000;
const DRUMROLL_SECONDS = 1.5;

function parseNames(text) {
  const all = String(text ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set();
  const unique = [];
  const dupes = new Set();
  for (const name of all) {
    const key = name.toLowerCase();
    if (seen.has(key)) dupes.add(name);
    else {
      seen.add(key);
      unique.push(name);
    }
  }
  return { unique, dupes: [...dupes] };
}

function getPeopleProblem({ unique, dupes }) {
  if (dupes.length) return `Duplicate names: ${dupes.join(', ')}. Each name must be unique.`;
  if (unique.length < MIN_PEOPLE) return `Add at least ${MIN_PEOPLE} unique names (${unique.length} so far).`;
  return '';
}

function randomSalt(length = 16) {
  const bytes = new Uint8Array(length / 2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Randomized backtracking. Every giver gets one receiver who is not themselves,
 * not already taken, and not excluded. Returns { status, targets }:
 * 'ok' | 'impossible' (search space fully explored) | 'exhausted' (attempt limit hit).
 */
function findAssignment(names, exclusions) {
  const n = names.length;
  const index = new Map(names.map((name, i) => [name, i]));
  const blocked = new Uint8Array(n * n);
  exclusions.forEach(([g, r]) => {
    const gi = index.get(g);
    const ri = index.get(r);
    if (gi !== undefined && ri !== undefined && gi !== ri) blocked[gi * n + ri] = 1;
  });
  const isAllowed = (g, r) => g !== r && !blocked[g * n + r];
  const all = names.map((_, i) => i);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Givers with the fewest options are placed first; ties keep random order.
    const givers = shuffle(all)
      .map((g) => ({ g, count: all.filter((r) => isAllowed(g, r)).length }))
      .sort((a, b) => a.count - b.count)
      .map((x) => x.g);
    const targets = new Int32Array(n).fill(-1);
    const taken = new Uint8Array(n);
    const budget = { steps: 0, over: false };

    const place = (k) => {
      if (k === n) return true;
      if (++budget.steps > NODE_BUDGET) {
        budget.over = true;
        return false;
      }
      const g = givers[k];
      const options = all.filter((r) => !taken[r] && isAllowed(g, r));
      for (const r of shuffle(options)) {
        taken[r] = 1;
        targets[g] = r;
        if (place(k + 1)) return true;
        taken[r] = 0;
        targets[g] = -1;
        if (budget.over) return false;
      }
      return false;
    };

    if (place(0)) return { status: 'ok', targets };
    if (!budget.over) return { status: 'impossible' };
  }
  return { status: 'exhausted' };
}

function Organizer() {
  const [peopleText, setPeopleText] = usePersistentState('ss.people', '');
  const [storedExclusions, setExclusions] = usePersistentState('ss.exclusions', []);
  const [draw, setDraw] = usePersistentState('ss.draw', null);
  const exclusions = Array.isArray(storedExclusions) ? storedExclusions : [];

  const [giver, setGiver] = useState('');
  const [receiver, setReceiver] = useState('');
  const [mutual, setMutual] = useState(false);
  const [exclError, setExclError] = useState('');
  const [genError, setGenError] = useState('');
  const [showList, setShowList] = useState(false);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef(null);
  const pres = usePresentation();
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const parsed = useMemo(() => parseNames(peopleText), [peopleText]);
  const names = parsed.unique;
  const nameSet = useMemo(() => new Set(names), [names]);
  const peopleProblem = getPeopleProblem(parsed);
  const signature = names.join('\n');
  const stale = !!draw && draw.signature !== signature;

  const links = useMemo(
    () =>
      draw
        ? draw.pairs.map(([g, r]) => ({ giver: g, receiver: r, url: buildShareUrl(TOOL_ID, { g, r, s: draw.salt }) }))
        : [],
    [draw],
  );

  const flash = (msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 2000);
  };

  const copyLink = async (url, name) => {
    const ok = await copyText(url);
    flash(ok ? `Link copied for ${name}` : 'Copy failed');
  };

  const copyAll = async () => {
    const ok = await copyText(links.map((l) => `${l.giver}: ${l.url}`).join('\n'));
    flash(ok ? 'All links copied' : 'Copy failed');
  };

  const addExclusion = () => {
    if (!giver || !receiver) {
      setExclError('Choose both a giver and a receiver.');
      return;
    }
    if (giver === receiver) {
      setExclError('Pick two different people.');
      return;
    }
    const wanted = mutual
      ? [
          [giver, receiver],
          [receiver, giver],
        ]
      : [[giver, receiver]];
    const existing = new Set(exclusions.map((pair) => JSON.stringify(pair)));
    const fresh = wanted.filter((pair) => !existing.has(JSON.stringify(pair)));
    if (!fresh.length) {
      setExclError('Already excluded.');
      return;
    }
    setExclusions([...exclusions, ...fresh]);
    setExclError('');
    setGiver('');
    setReceiver('');
  };

  const removeExclusion = (i) => setExclusions(exclusions.filter((_, idx) => idx !== i));

  const onGenerate = () => {
    if (peopleProblem) {
      setGenError(peopleProblem);
      return;
    }
    const res = findAssignment(names, exclusions);
    if (res.status === 'impossible') {
      setGenError('No valid assignment exists with these exclusions. Remove one or more and try again.');
      return;
    }
    if (res.status !== 'ok') {
      setGenError(`No assignment found after ${MAX_ATTEMPTS} attempts. Remove some exclusions and try again.`);
      return;
    }
    setGenError('');
    setShowList(false);
    setDraw({
      salt: randomSalt(16),
      signature,
      pairs: names.map((g, i) => [g, names[res.targets[i]]]),
    });
  };

  const resetGroup = () => {
    setDraw(null);
    setShowList(false);
    flash('Group reset');
  };

  return (
    <div className="stack">
      <Panel title="1. Participants">
        <Field label="Names, one per line" htmlFor="ss-people" hint="At least 3 unique names. Duplicates are not allowed, letter case ignored.">
          <Textarea
            id="ss-people"
            rows={7}
            value={peopleText}
            onChange={(e) => setPeopleText(e.target.value)}
            placeholder={'Ada\nGrace\nLinus'}
          />
        </Field>
        {peopleText.trim() && peopleProblem && <p className="ss-error" role="alert">{peopleProblem}</p>}
        {!peopleText.trim() && <p className="ss-hint muted">{names.length} names so far.</p>}
        <PresentationPreview
          summary={`${names.length} participants`}
          canPresent={names.length > 0}
          onPresent={pres.start}
        >
          <PreviewList items={names.slice(0, 500).map((n) => ({ key: n, primary: n }))} empty="No participants yet." />
        </PresentationPreview>
      </Panel>

      <Panel title="2. Exclusions (optional)">
        <p className="muted ss-hint">Prevent specific pairs, such as partners, from being matched.</p>
        <div className="ss-exclusion-form">
          <Field label="Giver" htmlFor="ss-giver">
            <Select id="ss-giver" value={giver} onChange={(e) => setGiver(e.target.value)}>
              <option value="">Choose a name</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cannot give to" htmlFor="ss-receiver">
            <Select id="ss-receiver" value={receiver} onChange={(e) => setReceiver(e.target.value)}>
              <option value="">Choose a name</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <Toggle checked={mutual} onChange={setMutual} label="Exclude both ways" />
          <Button variant="primary" className="ss-add" onClick={addExclusion}>
            Add
          </Button>
        </div>
        {exclError && <p className="ss-error" role="alert">{exclError}</p>}

        {exclusions.length > 0 && (
          <ul className="ss-list" aria-label="Added exclusions">
            {exclusions.map(([g, r], i) => {
              const valid = nameSet.has(g) && nameSet.has(r);
              return (
                <li key={`${g}|${r}`} className="ss-list-row">
                  <span className="ss-list-name">
                    {g} <span className="ss-arrow" aria-hidden="true">→</span> {r}
                  </span>
                  {!valid && <span className="ss-tag">not in list, ignored</span>}
                  <Button size="sm" variant="ghost" onClick={() => removeExclusion(i)} aria-label={`Remove exclusion ${g} to ${r}`}>
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="3. Generate">
        <div className="row">
          <Button variant="primary" size="lg" onClick={onGenerate}>
            Generate matches
          </Button>
          {genError && <p className="ss-error" role="alert">{genError}</p>}
        </div>
      </Panel>

      <Panel
        title="4. Share links"
        actions={
          draw && (
            <>
              <Button size="sm" onClick={copyAll}>
                Copy all links
              </Button>
              <Button size="sm" variant="ghost" onClick={resetGroup}>
                Reset group
              </Button>
            </>
          )
        }
      >
        {!draw && <EmptyState>Generate matches to create one private link per participant.</EmptyState>}
        {draw && (
          <>
            {stale && (
              <div className="ss-warn" role="status">
                Participants changed since this draw. Regenerate to refresh the links.
              </div>
            )}
            <ul className="ss-list" aria-label="Participant links">
              {links.map((l) => (
                <li key={l.giver} className="ss-list-row">
                  <span className="ss-list-name">{l.giver}</span>
                  <Button size="sm" onClick={() => copyLink(l.url, l.giver)}>
                    Copy link
                  </Button>
                  <Button size="sm" onClick={() => window.open(l.url, '_blank', 'noopener')}>
                    Open
                  </Button>
                </li>
              ))}
            </ul>
            <p className="ss-note muted">
              Links are encoded, not encrypted. Anyone holding a link can decode it.
            </p>

            <div className="ss-organizer-list">
              <Toggle checked={showList} onChange={setShowList} label="Reveal organizer list (organizer only)" />
              {showList && (
                <ul className="ss-list" aria-label="Organizer list">
                  {draw.pairs.map(([g, r]) => (
                    <li key={g} className="ss-list-row">
                      <span className="ss-list-name">
                        {g} <span className="ss-arrow" aria-hidden="true">→</span> {r}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
        {notice && (
          <p className="muted ss-hint" role="status">
            {notice}
          </p>
        )}
      </Panel>
      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Secret Santa">
        <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-4 pt-14 text-center">
          <p className="text-[clamp(1.5rem,4vw,3rem)] font-black text-white">Use the normal view to reveal matches</p>
          <p className="text-lg text-slate-400">Matches stay hidden on this screen.</p>
        </div>
      </PresentationOverlay>
    </div>
  );
}

function Reveal({ giver, receiver, onBack }) {
  const [phase, setPhase] = useState('idle'); // idle | rolling | revealed
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reveal = () => {
    if (phase !== 'idle') return;
    setPhase('rolling');
    playDrumroll(DRUMROLL_SECONDS);
    timer.current = setTimeout(() => {
      setPhase('revealed');
      fireConfetti();
    }, DRUMROLL_SECONDS * 1000);
  };

  const revealed = phase === 'revealed';

  return (
    <div className="ss-reveal">
      <p className="ss-kicker">Secret Santa</p>
      <h2 className="ss-hi">Hi {giver}</h2>
      <p className="muted">Tap to reveal your match</p>
      <button
        type="button"
        className={`ss-card-button ${phase === 'rolling' ? 'is-rolling' : ''}`}
        onClick={reveal}
        disabled={phase !== 'idle'}
        aria-label={revealed ? `Your match is ${receiver}` : 'Reveal your match'}
      >
        <span className={`ss-card ${revealed ? 'is-flipped' : ''}`} aria-hidden="true">
          <span className="ss-face ss-face-front">
            <span className="ss-gift">🎁</span>
            <span>Tap</span>
          </span>
          <span className="ss-face ss-face-back">{receiver}</span>
        </span>
      </button>
      <p className="ss-keep">Keep it secret.</p>
      <Button variant="ghost" onClick={onBack}>
        Back to organizer view
      </Button>
    </div>
  );
}

export default function SecretSanta() {
  const payload = useSharedPayload(TOOL_ID);
  const [view, setView] = useState(() => (payload && payload.g && payload.r ? 'reveal' : 'organizer'));

  if (view === 'reveal') {
    const backToOrganizer = () => {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
      setView('organizer');
    };
    return <Reveal giver={String(payload.g)} receiver={String(payload.r)} onBack={backToOrganizer} />;
  }

  return <Organizer />;
}
