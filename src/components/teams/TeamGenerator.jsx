import { useEffect, useMemo, useRef, useState } from 'react';
import { usePersistentState } from '../../lib/storage.js';
import { copyText, downloadText } from '../../lib/export.js';
import { pickOne, randomInt, shuffle } from '../../lib/random.js';
import {
  Button,
  Field,
  EmptyState,
  Input,
  Panel,
  Segmented,
  ShareButton,
  Stat,
  Textarea,
  Toggle,
  useSharedPayload,
} from '../ui/index.jsx';
import { PresentationOverlay, PresentationPreview, usePresentation } from '../presentation/Presentation.jsx';
import TeamStage from '../presentation/TeamStage.jsx';
import './teams.css';

const TOOL_ID = 'team-generator';
const MODE_OPTIONS = [
  { value: 'teams', label: 'Number of teams' },
  { value: 'size', label: 'Max people per team' },
];
const MODES = MODE_OPTIONS.map((o) => o.value);

/** "Name" or "Name, 7" per line. Bad skill values fall back to 1 with a warning. */
function parseNames(text) {
  const people = [];
  const warnings = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    let name = line;
    let skill = 1;
    const comma = line.lastIndexOf(',');
    if (comma !== -1) {
      const rawSkill = line.slice(comma + 1).trim();
      const n = Number(rawSkill);
      const valid = rawSkill !== '' && Number.isFinite(n) && n >= 0;
      if (valid) {
        name = line.slice(0, comma).trim();
        skill = n;
      } else {
        warnings.push(`Line ${i + 1}: skill "${rawSkill || '(empty)'}" is not a number. Using 1.`);
      }
    }
    if (!name) {
      warnings.push(`Line ${i + 1}: missing name, skipped.`);
      return;
    }
    people.push({ name, skill });
  });
  return { people, warnings };
}

function parseTeamNames(text) {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Team sizes that differ by at most 1. */
function evenSizes(total, count) {
  const base = Math.floor(total / count);
  const extra = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

function validationError(count, mode, value) {
  if (count === 0) return 'Add at least one name.';
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) return 'Enter a whole number of 1 or more.';
  if (mode === 'teams' && num > count) {
    return `Only ${count} ${count === 1 ? 'person' : 'people'}, so at most ${count} teams.`;
  }
  return null;
}

function buildTeams(people, count, balance) {
  const teams = Array.from({ length: count }, () => ({ members: [], total: 0 }));

  if (!balance) {
    shuffle(people).forEach((p, i) => teams[i % count].members.push(p));
    return teams;
  }

  const caps = shuffle(evenSizes(people.length, count));
  const ordered = shuffle(people).sort((a, b) => b.skill - a.skill);
  ordered.forEach((p) => {
    const open = teams.map((_, i) => i).filter((i) => teams[i].members.length < caps[i]);
    const lowest = Math.min(...open.map((i) => teams[i].total));
    const tied = open.filter((i) => teams[i].total === lowest);
    const target = teams[pickOne(tied)];
    target.members.push(p);
    target.total += p.skill;
  });
  return teams;
}

function planTeams(names, mode, value, balance) {
  const { people } = parseNames(names);
  const error = validationError(people.length, mode, value);
  if (error) return { error };
  const num = Number(value);
  const count = mode === 'teams' ? num : Math.ceil(people.length / num);
  return { teams: buildTeams(people, count, balance), balance };
}

const fmt = (n) => String(Number(n.toFixed(2)));

function teamsToText(teams) {
  return teams.map((t) => `${t.name}: ${t.members.map((m) => m.name).join(', ')}`).join('\n');
}

export default function TeamGenerator() {
  const shared = useSharedPayload(TOOL_ID);
  const [names, setNames] = usePersistentState('tg.names', '');
  const [teamNames, setTeamNames] = usePersistentState('tg.teamNames', '');
  const [mode, setMode] = usePersistentState('tg.mode', 'teams');
  const [value, setValue] = usePersistentState('tg.value', '2');
  const [balance, setBalance] = usePersistentState('tg.balance', false);
  const [result, setResult] = useState(null);
  const [flash, setFlash] = useState('');
  const appliedShare = useRef(false);
  const flashTimer = useRef(null);

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  useEffect(() => {
    if (appliedShare.current || !shared) return;
    appliedShare.current = true;
    const next = {
      names: typeof shared.n === 'string' ? shared.n : names,
      mode: MODES.includes(shared.m) ? shared.m : mode,
      value: shared.v !== undefined && shared.v !== null ? String(shared.v) : value,
      balance: typeof shared.b === 'boolean' ? shared.b : balance,
    };
    setNames(next.names);
    setMode(next.mode);
    setValue(next.value);
    setBalance(next.balance);
    const plan = planTeams(next.names, next.mode, next.value, next.balance);
    if (!plan.error) setResult(plan);
  }, [shared, names, mode, value, balance, setNames, setMode, setValue, setBalance]);

  const parsed = useMemo(() => parseNames(names), [names]);
  const error = validationError(parsed.people.length, mode, value);
  const customNames = parseTeamNames(teamNames);
  const teamLabel = (i) => customNames[i] || `Team ${i + 1}`;

  const displayTeams = result
    ? result.teams.map((t, i) => ({ name: teamLabel(i), members: t.members, total: t.total }))
    : [];
  const totals = displayTeams.map((t) => t.total);
  const spread = totals.length ? Math.max(...totals) - Math.min(...totals) : 0;

  const onGenerate = () => {
    const plan = planTeams(names, mode, value, balance);
    if (!plan.error) setResult(plan);
  };

  const say = (msg) => {
    setFlash(msg);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(''), 2000);
  };

  const onCopy = async () => {
    const ok = await copyText(teamsToText(displayTeams));
    say(ok ? 'Copied to clipboard' : 'Copy failed');
  };

  const onDownload = () => {
    downloadText('teams.txt', teamsToText(displayTeams));
    say('Downloaded');
  };

  const countLabel = `${parsed.people.length} ${parsed.people.length === 1 ? 'person' : 'people'}`;

  // Stable identity per split result so TeamStage replays its cascade only on a new split.
  const presentTeams = useMemo(
    () => (result ? result.teams.map((t, i) => ({ name: teamLabel(i), members: t.members.map((m) => m.name) })) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result, teamNames],
  );
  const presentation = usePresentation();
  const planCount = !error && parsed.people.length
    ? mode === 'teams'
      ? Number(value)
      : Math.ceil(parsed.people.length / Number(value))
    : 0;
  const personWord = parsed.people.length === 1 ? 'person' : 'people';
  const teamWord = planCount === 1 ? 'team' : 'teams';

  return (
    <div className="tm-layout">
      <div className="stack">
        <Panel title="People">
          <Field label="Names" hint={`${countLabel}. Add a skill after a comma, e.g. "Alice, 7".`} htmlFor="tg-names">
            <Textarea
              id="tg-names"
              rows={10}
              spellCheck={false}
              placeholder={'Alice, 7\nBob, 3\nCarla'}
              value={names}
              onChange={(e) => setNames(e.target.value)}
            />
          </Field>

          {parsed.warnings.length > 0 && (
            <ul className="tm-warnings" role="status">
              {parsed.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}

          <div className="field">
            <span className="field-label">Split by</span>
            <Segmented label="Split by" options={MODE_OPTIONS} value={mode} onChange={setMode} />
          </div>

          <Field
            label={mode === 'teams' ? 'Number of teams' : 'Max people per team'}
            htmlFor="tg-value"
            hint={
              mode === 'teams'
                ? 'Sizes differ by at most one person.'
                : 'Teams = people / max, rounded up. Sizes differ by at most one.'
            }
          >
            <Input
              id="tg-value"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>

          <Field label="Team names (optional)" htmlFor="tg-team-names" hint="Comma-separated. Unnamed teams use Team 1, Team 2...">
            <Input
              id="tg-team-names"
              placeholder="Red, Blue, Green"
              value={teamNames}
              onChange={(e) => setTeamNames(e.target.value)}
            />
          </Field>

          <div className="field">
            <Toggle checked={balance} onChange={setBalance} label="Balance by skill" />
            <span className="field-hint">Places the highest skills first, always into the lightest team.</span>
          </div>

          {error && (
            <div className="tm-error" role="alert">
              {error}
            </div>
          )}

          <PresentationPreview
            summary={countLabel}
            canPresent={parsed.people.length > 0 && !error}
            onPresent={presentation.start}
          >
            <p className="m-0 py-2 text-[var(--text)]">
              {error ? (
                <span className="text-[var(--muted)]">{error}</span>
              ) : (
                <>
                  Ready to split <strong>{parsed.people.length}</strong> {personWord} into{' '}
                  <strong>{planCount}</strong> {teamWord}
                </>
              )}
            </p>
            <p className="m-0 pb-2 text-xs text-[var(--muted)]">Each person is listed in the stage after the split.</p>
          </PresentationPreview>

          <div className="tm-actions">
            <Button variant="primary" size="lg" onClick={onGenerate} disabled={!!error}>
              {result ? 'Regenerate' : 'Generate teams'}
            </Button>
            <ShareButton toolId={TOOL_ID} data={{ n: names, m: mode, v: value, b: balance }} />
          </div>
        </Panel>
      </div>

      <Panel
        title="Teams"
        actions={
          result && (
            <>
              <span className="muted tm-flash" role="status">
                {flash}
              </span>
              <Button variant="ghost" size="sm" onClick={onCopy}>
                Copy to clipboard
              </Button>
              <Button variant="ghost" size="sm" onClick={onDownload}>
                Download .txt
              </Button>
            </>
          )
        }
      >
        {!result ? (
          <EmptyState>Teams will appear here. Add names and generate.</EmptyState>
        ) : (
          <>
            <div className="tm-stats">
              <Stat label="Teams" value={displayTeams.length} />
              <Stat label="People" value={displayTeams.reduce((s, t) => s + t.members.length, 0)} />
              {result.balance && <Stat label="Skill spread" value={fmt(spread)} />}
            </div>
            <div className="tm-grid">
              {displayTeams.map((team, i) => (
                <article className="tm-card" key={i} style={{ '--i': i }}>
                  <header className="tm-card-head">
                    <h3 className="tm-card-title">{team.name}</h3>
                  </header>
                  <ol className="tm-members">
                    {team.members.map((m, j) => (
                      <li key={j}>
                        <span>{m.name}</span>
                        {result.balance && <span className="tm-skill">{fmt(m.skill)}</span>}
                      </li>
                    ))}
                  </ol>
                  <footer className="tm-card-foot muted">
                    <span>
                      {team.members.length} {team.members.length === 1 ? 'member' : 'members'}
                    </span>
                    {result.balance && <span>Skill {fmt(team.total)}</span>}
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
      </Panel>

      <PresentationOverlay open={presentation.presenting} onExit={presentation.stop} title="Random Team Generator">
        <TeamStage
          people={parsed.people.map((p) => p.name)}
          teams={presentTeams}
          onGenerate={onGenerate}
          canGenerate={!error}
        />
      </PresentationOverlay>
    </div>
  );
}
