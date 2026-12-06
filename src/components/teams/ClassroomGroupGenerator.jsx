import { useEffect, useMemo, useRef, useState } from 'react';
import { usePersistentState } from '../../lib/storage.js';
import { copyText, downloadText } from '../../lib/export.js';
import { shuffle } from '../../lib/random.js';
import { PresentationOverlay, PresentationPreview, usePresentation } from '../presentation/Presentation.jsx';
import TeamStage from '../presentation/TeamStage.jsx';
import {
  Button,
  EmptyState,
  Field,
  Input,
  Panel,
  Segmented,
  Select,
  ShareButton,
  Stat,
  Textarea,
  useSharedPayload,
} from '../ui/index.jsx';
import './teams.css';

const TOOL_ID = 'classroom-group-generator';
const MAX_ATTEMPTS = 5000;
const PALETTE = ['#e63946', '#ffb703', '#2a9d8f', '#4cc9f0', '#b388eb', '#f4845f'];
const MODE_OPTIONS = [
  { value: 'groups', label: 'Number of groups' },
  { value: 'size', label: 'Group size' },
];
const MODES = MODE_OPTIONS.map((o) => o.value);

/** Unique, trimmed names from one-per-line text. */
function parseStudents(text) {
  const seen = new Set();
  const list = [];
  let duplicates = 0;
  text.split('\n').forEach((raw) => {
    const name = raw.trim();
    if (!name) return;
    if (seen.has(name)) {
      duplicates += 1;
      return;
    }
    seen.add(name);
    list.push(name);
  });
  return { list, duplicates };
}

/** Pairs that refer to students still in the list. */
function activePairs(pairs, list) {
  const set = new Set(list);
  return pairs.filter(([a, b]) => set.has(a) && set.has(b));
}

/** Group sizes that differ by at most 1. */
function evenSizes(total, count) {
  const base = Math.floor(total / count);
  const extra = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

function validationError(count, mode, value) {
  if (count < 2) return 'Add at least two students.';
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) return 'Enter a whole number of 1 or more.';
  if (mode === 'groups' && num > count) {
    return `Only ${count} students, so at most ${count} groups.`;
  }
  return null;
}

/**
 * Random assignment with retries. Keeps the attempt with the fewest keep-apart clashes.
 * Returns { groups: string[][], bad: [a, b][], solved, attempts }.
 */
function solve(list, sizes, pairs) {
  let best = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const order = shuffle(list);
    const groupOf = new Map();
    const groups = [];
    let pos = 0;
    shuffle(sizes).forEach((size, g) => {
      const members = order.slice(pos, pos + size);
      pos += size;
      members.forEach((name) => groupOf.set(name, g));
      groups.push(members);
    });
    const bad = pairs.filter(([a, b]) => groupOf.get(a) === groupOf.get(b));
    if (!best || bad.length < best.bad.length) best = { groups, bad };
    if (bad.length === 0) return { groups, bad, solved: true, attempts: attempt };
  }
  return { ...best, solved: false, attempts: MAX_ATTEMPTS };
}

function planGroups(list, pairs, mode, value) {
  const error = validationError(list.length, mode, value);
  if (error) return { error };
  const num = Number(value);
  const count = mode === 'groups' ? num : Math.ceil(list.length / num);
  const result = solve(list, evenSizes(list.length, count), activePairs(pairs, list));
  return { ...result, pairCount: activePairs(pairs, list).length };
}

function groupsToText(groups) {
  return groups.map((g, i) => `Group ${i + 1}: ${g.join(', ')}`).join('\n');
}

export default function ClassroomGroupGenerator() {
  const shared = useSharedPayload(TOOL_ID);
  const [students, setStudents] = usePersistentState('cg.students', '');
  const [pairs, setPairs] = usePersistentState('cg.apart', []);
  const [mode, setMode] = usePersistentState('cg.mode', 'groups');
  const [value, setValue] = usePersistentState('cg.value', '3');
  const [selA, setSelA] = useState('');
  const [selB, setSelB] = useState('');
  const [pairError, setPairError] = useState('');
  const [result, setResult] = useState(null);
  const [flash, setFlash] = useState('');
  const appliedShare = useRef(false);
  const flashTimer = useRef(null);

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  useEffect(() => {
    if (appliedShare.current || !shared) return;
    appliedShare.current = true;
    const nextStudents = typeof shared.s === 'string' ? shared.s : students;
    const nextPairs = Array.isArray(shared.a)
      ? shared.a.filter((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string'))
      : pairs;
    const nextMode = MODES.includes(shared.m) ? shared.m : mode;
    const nextValue = shared.v !== undefined && shared.v !== null ? String(shared.v) : value;
    setStudents(nextStudents);
    setPairs(nextPairs);
    setMode(nextMode);
    setValue(nextValue);
    const plan = planGroups(parseStudents(nextStudents).list, nextPairs, nextMode, nextValue);
    if (!plan.error) setResult(plan);
  }, [shared, students, pairs, mode, value, setStudents, setPairs, setMode, setValue]);

  const { list, duplicates } = useMemo(() => parseStudents(students), [students]);
  const error = validationError(list.length, mode, value);
  const shownPairs = pairs.map(([a, b]) => ({ a, b, stale: !(list.includes(a) && list.includes(b)) }));
  const aValue = list.includes(selA) ? selA : '';
  const bValue = list.includes(selB) ? selB : '';

  const addPair = () => {
    if (!aValue || !bValue) {
      setPairError('Choose two students.');
      return;
    }
    if (aValue === bValue) {
      setPairError('A pair needs two different students.');
      return;
    }
    const exists = pairs.some(([x, y]) => (x === aValue && y === bValue) || (x === bValue && y === aValue));
    if (exists) {
      setPairError('That pair is already listed.');
      return;
    }
    setPairs([...pairs, [aValue, bValue]]);
    setPairError('');
  };

  const removePair = (index) => {
    setPairs(pairs.filter((_, i) => i !== index));
  };

  const onGenerate = () => {
    const plan = planGroups(list, pairs, mode, value);
    if (!plan.error) setResult(plan);
  };

  const say = (msg) => {
    setFlash(msg);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(''), 2000);
  };

  const onCopy = async () => {
    const ok = await copyText(groupsToText(result.groups));
    say(ok ? 'Copied to clipboard' : 'Copy failed');
  };

  const onDownload = () => {
    downloadText('groups.txt', groupsToText(result.groups));
    say('Downloaded');
  };

  const clashNames = useMemo(() => new Set(result ? result.bad.flat() : []), [result]);
  const countLabel = `${list.length} ${list.length === 1 ? 'student' : 'students'}`;
  const presentation = usePresentation();
  const planCount = !error && list.length
    ? mode === 'groups'
      ? Number(value)
      : Math.ceil(list.length / Number(value))
    : 0;

  // Stable identity per result so TeamStage replays its cascade only on a new split.
  const presentGroups = useMemo(
    () => (result ? result.groups.map((g, i) => ({ name: `Group ${i + 1}`, members: g })) : null),
    [result],
  );

  return (
    <div className="cg-layout">
      <div className="stack">
        <Panel title="Students">
          <Field
            label="Student list"
            htmlFor="cg-students"
            hint={`${countLabel}. One name per line.`}
          >
            <Textarea
              id="cg-students"
              rows={10}
              spellCheck={false}
              placeholder={'Ava\nBen\nChloe\nDev'}
              value={students}
              onChange={(e) => setStudents(e.target.value)}
            />
          </Field>
          {list.length < 2 && (
            <div className="cg-warnings" role="status">
              Add at least two students to form groups.
            </div>
          )}
          {duplicates > 0 && (
            <div className="cg-warnings" role="status">
              {duplicates} duplicate {duplicates === 1 ? 'name was' : 'names were'} ignored.
            </div>
          )}
        </Panel>

        <Panel title="Keep apart">
          <div className="cg-pair-row">
            <Field label="Student A" htmlFor="cg-pair-a">
              <Select id="cg-pair-a" value={aValue} onChange={(e) => setSelA(e.target.value)}>
                <option value="">Select a student</option>
                {list.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Student B" htmlFor="cg-pair-b">
              <Select id="cg-pair-b" value={bValue} onChange={(e) => setSelB(e.target.value)}>
                <option value="">Select a student</option>
                {list.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Button onClick={addPair} disabled={list.length < 2}>
              Add pair
            </Button>
          </div>
          {pairError && (
            <div className="cg-error" role="alert">
              {pairError}
            </div>
          )}

          {shownPairs.length === 0 ? (
            <p className="muted cg-note">No pairs yet. Pairs are kept in different groups when possible.</p>
          ) : (
            <ul className="cg-pairs">
              {shownPairs.map((p, i) => (
                <li key={`${p.a}|${p.b}|${i}`} className={p.stale ? 'is-stale' : ''}>
                  <span>
                    {p.a} <span className="muted">&amp;</span> {p.b}
                    {p.stale && <span className="muted cg-stale"> (not in list, ignored)</span>}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => removePair(i)} aria-label={`Remove pair ${p.a} and ${p.b}`}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Groups">
          <div className="field">
            <span className="field-label">Group settings</span>
            <Segmented label="Group settings" options={MODE_OPTIONS} value={mode} onChange={setMode} />
          </div>
          <Field
            label={mode === 'groups' ? 'Number of groups' : 'Group size'}
            htmlFor="cg-value"
            hint={mode === 'groups' ? 'Sizes differ by at most one student.' : 'Groups = students / size, rounded up.'}
          >
            <Input
              id="cg-value"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>
          {error && (
            <div className="cg-error" role="alert">
              {error}
            </div>
          )}
          <PresentationPreview
            summary={countLabel}
            canPresent={list.length > 0 && !error}
            onPresent={presentation.start}
          >
            <p className="m-0 py-2 text-[var(--text)]">
              {error ? (
                <span className="text-[var(--muted)]">{error}</span>
              ) : (
                <>
                  Ready to split <strong>{list.length}</strong> {list.length === 1 ? 'student' : 'students'} into{' '}
                  <strong>{planCount}</strong> {planCount === 1 ? 'group' : 'groups'}
                </>
              )}
            </p>
            <ol className="m-0 list-none p-0 pb-2 text-sm text-[var(--muted)]">
              {list.map((name) => (
                <li key={name} className="truncate py-0.5">{name}</li>
              ))}
            </ol>
          </PresentationPreview>
          <div className="cg-actions">
            <Button variant="primary" size="lg" onClick={onGenerate} disabled={!!error}>
              Generate groups
            </Button>
            <ShareButton toolId={TOOL_ID} data={{ s: students, a: pairs, m: mode, v: value }} />
          </div>
        </Panel>
      </div>

      <Panel
        title="Result"
        actions={
          result && (
            <>
              <span className="muted cg-flash" role="status">
                {flash}
              </span>
              <Button variant="ghost" size="sm" onClick={onCopy}>
                Copy results
              </Button>
              <Button variant="ghost" size="sm" onClick={onDownload}>
                Download .txt
              </Button>
              <Button variant="ghost" size="sm" onClick={onGenerate}>
                Shuffle again
              </Button>
            </>
          )
        }
      >
        {!result ? (
          <EmptyState>Groups will appear here. Add students and generate.</EmptyState>
        ) : (
          <>
            {result.solved ? (
              <div className="cg-status is-ok" role="status">
                {result.pairCount
                  ? `All ${result.pairCount} keep-apart ${result.pairCount === 1 ? 'pair is' : 'pairs are'} separated.`
                  : 'Groups generated.'}
              </div>
            ) : (
              <div className="cg-status is-warn" role="alert">
                Could not separate every pair after {MAX_ATTEMPTS.toLocaleString()} attempts. Showing the best
                arrangement with {result.bad.length} {result.bad.length === 1 ? 'clash' : 'clashes'} highlighted.
              </div>
            )}

            <div className="cg-stats">
              <Stat label="Groups" value={result.groups.length} />
              <Stat label="Students" value={result.groups.reduce((s, g) => s + g.length, 0)} />
              <Stat label="Clashes" value={result.bad.length} />
            </div>

            <div className="cg-groups">
              {result.groups.map((members, g) => (
                <article
                  className="cg-group"
                  key={g}
                  style={{ '--group-color': PALETTE[g % PALETTE.length], '--i': g }}
                >
                  <header className="cg-group-head">
                    <h3 className="cg-group-title">Group {g + 1}</h3>
                    <span className="muted">
                      {members.length} {members.length === 1 ? 'student' : 'students'}
                    </span>
                  </header>
                  <div className="cg-desks">
                    {members.map((name) => {
                      const clash = clashNames.has(name);
                      return (
                        <div
                          key={name}
                          className={`cg-desk ${clash ? 'is-conflict' : ''}`}
                          title={clash ? `${name} is paired with someone in this group` : name}
                        >
                          {clash && <span className="cg-desk-tag">Clash</span>}
                          <span>{name}</span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </Panel>

      <PresentationOverlay open={presentation.presenting} onExit={presentation.stop} title="Classroom Group Generator">
        <TeamStage
          people={list}
          teams={presentGroups}
          onGenerate={onGenerate}
          canGenerate={!error}
        />
      </PresentationOverlay>
    </div>
  );
}
