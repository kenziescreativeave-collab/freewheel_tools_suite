import { useEffect, useRef, useState } from 'react';
import { Button, Field, Input, Panel, Segmented, Stat, Toggle, EmptyState } from '../ui/index.jsx';
import { randomInt } from '../../lib/random.js';
import { usePersistentState } from '../../lib/storage.js';
import { playDiceRoll } from '../../lib/audio.js';
import { copyText } from '../../lib/export.js';
import './games.css';

const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100];
const MODE_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'advantage', label: 'Advantage' },
  { value: 'disadvantage', label: 'Disadvantage' },
];
const MAX_HISTORY = 100;
const MAX_COUNT = 20;
const MOD_MIN = -20;
const MOD_MAX = 20;
const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

const rollDie = (sides) => randomInt(1, sides);
const clampMod = (n) => Math.max(MOD_MIN, Math.min(MOD_MAX, Number.isFinite(n) ? Math.trunc(n) : 0));
const formatMod = (m) => (m > 0 ? `+${m}` : `${m}`);
const abilityMod = (score) => Math.floor((score - 10) / 2);
const isSingleD20 = (tray) => tray.length === 1 && tray[0].sides === 20 && tray[0].count === 1;

function describeGroups(groups) {
  return groups
    .map((g) =>
      g.keptIndex !== null
        ? `d${g.sides} [${g.values.join(' / ')}] kept ${g.subtotal}`
        : `d${g.sides} [${g.values.join(', ')}]`,
    )
    .join(' | ');
}

function useFlash() {
  const [msg, setMsg] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = (text) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 1800);
  };
  return [msg, flash];
}

function Face({ sides, value, tone, dropped }) {
  const cls = ['dnd-face', tone && `is-${tone}`, dropped && 'is-dropped'].filter(Boolean).join(' ');
  return (
    <div className={cls} aria-label={`d${sides} result ${value}${dropped ? ', dropped' : ''}`}>
      <span className="dnd-face-sides">d{sides}</span>
      <span className="dnd-face-value">{value}</span>
      {sides === 100 && <span className="dnd-face-sub">{value}%</span>}
    </div>
  );
}

function GroupRow({ group, natural }) {
  const adv = group.keptIndex !== null;
  const count = group.values.length;
  return (
    <div className="dnd-group">
      <div className="dnd-group-head">
        <span className="chip">
          {adv ? `2d20 (${group.mode === 'advantage' ? 'adv' : 'dis'})` : `${count}d${group.sides}`}
        </span>
        <span className="muted">
          Subtotal <strong className="dnd-subtotal">{group.subtotal}</strong>
        </span>
      </div>
      <div className="dnd-faces">
        {group.values.map((v, i) => {
          const kept = !adv || i === group.keptIndex;
          let tone = null;
          if (kept && natural === 20) tone = 'nat20';
          else if (kept && natural === 1) tone = 'nat1';
          else if (adv && kept) tone = 'kept';
          return <Face key={i} sides={group.sides} value={v} tone={tone} dropped={!kept} />;
        })}
      </div>
    </div>
  );
}

export default function DndDiceRoller() {
  const [tray, setTray] = usePersistentState('dnd.tray', []);
  const [modifier, setModifier] = usePersistentState('dnd.modifier', 0);
  const [modDraft, setModDraft] = useState(String(modifier));
  const [mode, setMode] = usePersistentState('dnd.mode', 'normal');
  const [sound, setSound] = usePersistentState('dnd.sound', true);
  const [history, setHistory] = usePersistentState('dnd.history', []);
  const [statArray, setStatArray] = usePersistentState('dnd.statArray', null);
  const [historyMsg, flashHistory] = useFlash();
  const [statMsg, flashStat] = useFlash();

  const single = isSingleD20(tray);
  const advActive = single && mode !== 'normal';
  const current = history[0] ?? null;
  const trayCount = tray.reduce((s, i) => s + i.count, 0);

  const addDie = (sides) => {
    setTray((t) => {
      const exists = t.find((i) => i.sides === sides);
      if (exists) return t.map((i) => (i.sides === sides && i.count < MAX_COUNT ? { ...i, count: i.count + 1 } : i));
      return [...t, { sides, count: 1 }];
    });
  };
  const bumpDie = (sides, delta) => {
    setTray((t) => t.map((i) => (i.sides === sides ? { ...i, count: Math.max(1, Math.min(MAX_COUNT, i.count + delta)) } : i)));
  };
  const removeDie = (sides) => setTray((t) => t.filter((i) => i.sides !== sides));

  const commitMod = (n) => {
    const c = clampMod(n);
    setModifier(c);
    setModDraft(String(c));
  };

  const onRoll = () => {
    if (!tray.length) return;
    const useAdv = advActive;
    const groups = tray.map((item) => {
      if (useAdv) {
        const values = [rollDie(20), rollDie(20)];
        const keptIndex =
          mode === 'advantage' ? (values[0] >= values[1] ? 0 : 1) : values[0] <= values[1] ? 0 : 1;
        return { sides: 20, values, keptIndex, mode, subtotal: values[keptIndex] };
      }
      const values = Array.from({ length: item.count }, () => rollDie(item.sides));
      const subtotal = values.reduce((s, v) => s + v, 0);
      return { sides: item.sides, values, keptIndex: null, mode: null, subtotal };
    });
    const sum = groups.reduce((s, g) => s + g.subtotal, 0);
    const total = sum + modifier;
    const expr =
      tray.map((i) => `${i.count}d${i.sides}`).join('+') +
      (modifier ? formatMod(modifier) : '') +
      (useAdv ? (mode === 'advantage' ? ' (adv)' : ' (dis)') : '');
    const record = {
      id: `${Date.now()}-${randomInt(0, 2147483647)}`,
      at: new Date().toISOString(),
      expr,
      groups,
      modifier,
      total,
    };
    setHistory((h) => [record, ...h].slice(0, MAX_HISTORY));
    if (sound) playDiceRoll();
  };

  const onGenerateStats = () => {
    const next = {
      at: new Date().toISOString(),
      scores: ABILITIES.map((ability) => {
        const dice = Array.from({ length: 4 }, () => rollDie(6));
        let dropIndex = 0;
        dice.forEach((v, i) => {
          if (v < dice[dropIndex]) dropIndex = i;
        });
        const score = dice.reduce((s, v, i) => (i === dropIndex ? s : s + v), 0);
        return { ability, dice, dropIndex, score };
      }),
    };
    setStatArray(next);
    if (sound) playDiceRoll();
  };

  const onCopyHistory = async () => {
    const text = history
      .map((h) => `${new Date(h.at).toLocaleString()} | ${h.expr} | ${describeGroups(h.groups)} | total ${h.total}`)
      .join('\n');
    const ok = await copyText(text);
    flashHistory(ok ? 'History copied' : 'Copy failed');
  };

  const onCopyStats = async () => {
    if (!statArray) return;
    const lines = statArray.scores.map((s) => `${s.ability} ${s.score} (${formatMod(abilityMod(s.score))})`);
    const total = statArray.scores.reduce((s, x) => s + x.score, 0);
    const modTotal = statArray.scores.reduce((s, x) => s + abilityMod(x.score), 0);
    lines.push(`Total ${total} | Modifiers ${formatMod(modTotal)}`);
    const ok = await copyText(lines.join('\n'));
    flashStat(ok ? 'Array copied' : 'Copy failed');
  };

  const statTotal = statArray ? statArray.scores.reduce((s, x) => s + x.score, 0) : 0;
  const statModTotal = statArray ? statArray.scores.reduce((s, x) => s + abilityMod(x.score), 0) : 0;
  // Natural 20/1 highlighting applies only when the roll was a single d20 (count 1, or advantage/disadvantage).
  const naturalOf = (rec) => {
    if (!rec || rec.groups.length !== 1) return null;
    const g = rec.groups[0];
    return g.sides === 20 && (g.keptIndex !== null || g.values.length === 1) ? g.subtotal : null;
  };

  return (
    <div className="stack dnd-root">
      <div className="grid-2">
        <Panel
          title="Dice tray"
          actions={
            <Toggle checked={sound} onChange={setSound} label="Sound" />
          }
        >
          <div className="stack">
            <Field label="Add die">
              <div className="dnd-die-buttons" role="group" aria-label="Add a die to the tray">
                {DIE_SIDES.map((s) => (
                  <Button key={s} onClick={() => addDie(s)} className="dnd-die-btn">
                    d{s}
                  </Button>
                ))}
              </div>
            </Field>

            <div className="dnd-tray-wrap">
              <div className="dnd-tray-head">
                <span className="field-label">Roll tray</span>
                <Button variant="ghost" size="sm" onClick={() => setTray([])} disabled={!tray.length}>
                  Clear tray
                </Button>
              </div>
              {tray.length === 0 ? (
                <EmptyState>Click a die to add it to the tray.</EmptyState>
              ) : (
                <ul className="dnd-tray" aria-label="Dice in tray">
                  {tray.map((item) => (
                    <li key={item.sides} className="dnd-tray-item">
                      <span className="dnd-tray-name">d{item.sides}</span>
                      <div className="dnd-counter">
                        <Button
                          size="sm"
                          aria-label={`Fewer d${item.sides}`}
                          onClick={() => bumpDie(item.sides, -1)}
                          disabled={item.count <= 1}
                        >
                          −
                        </Button>
                        <span className="dnd-counter-value" aria-live="polite">
                          {item.count}
                        </span>
                        <Button
                          size="sm"
                          aria-label={`More d${item.sides}`}
                          onClick={() => bumpDie(item.sides, 1)}
                          disabled={item.count >= MAX_COUNT}
                        >
                          +
                        </Button>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeDie(item.sides)}>
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {tray.length > 0 && (
                <div className="muted dnd-expr">
                  {tray.map((i) => `${i.count}d${i.sides}`).join(' + ')}
                  {modifier ? ` ${formatMod(modifier)}` : ''} · {trayCount} {trayCount === 1 ? 'die' : 'dice'}
                </div>
              )}
            </div>

            <div className="grid-2 dnd-controls">
              <Field label="Modifier" htmlFor="dnd-mod" hint={`Applied once to the total. Range ${MOD_MIN} to ${MOD_MAX}.`}>
                <div className="row">
                  <Button size="sm" aria-label="Decrease modifier" onClick={() => commitMod(modifier - 1)} disabled={modifier <= MOD_MIN}>
                    −
                  </Button>
                  <Input
                    id="dnd-mod"
                    type="number"
                    min={MOD_MIN}
                    max={MOD_MAX}
                    step={1}
                    className="dnd-mod-input"
                    value={modDraft}
                    onChange={(e) => setModDraft(e.target.value)}
                    onBlur={() => commitMod(parseInt(modDraft, 10))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitMod(parseInt(modDraft, 10));
                    }}
                  />
                  <Button size="sm" aria-label="Increase modifier" onClick={() => commitMod(modifier + 1)} disabled={modifier >= MOD_MAX}>
                    +
                  </Button>
                </div>
              </Field>

              <Field label="Roll mode" hint={mode !== 'normal' && !single ? 'Advantage and disadvantage apply only to a single d20. This roll is normal.' : 'Applies to a single d20 only.'}>
                <Segmented label="Roll mode" options={MODE_OPTIONS} value={mode} onChange={setMode} />
              </Field>
            </div>

            <Button variant="primary" size="lg" onClick={onRoll} disabled={!tray.length} className="dnd-roll-btn">
              Roll {tray.length ? `(${trayCount})` : ''}
            </Button>
          </div>
        </Panel>

        <Panel title="Result">
          {current ? (
            <div className="stack">
              <div className="row dnd-result-head">
                <span className="chip mono">{current.expr}</span>
                <span className="muted">{new Date(current.at).toLocaleTimeString()}</span>
              </div>
              {current.groups.map((g, i) => (
                <GroupRow key={i} group={g} natural={naturalOf(current)} />
              ))}
              <div className="dnd-total" aria-live="polite">
                <span className="muted">Total</span>
                <span className="dnd-total-value">{current.total}</span>
                {current.modifier !== 0 && <span className="muted">incl. {formatMod(current.modifier)}</span>}
              </div>
            </div>
          ) : (
            <EmptyState>Build a tray and roll.</EmptyState>
          )}
        </Panel>
      </div>

      <Panel
        title="Roll history"
        actions={
          <>
            <span className="muted" role="status">{historyMsg}</span>
            <Button variant="ghost" size="sm" onClick={onCopyHistory} disabled={!history.length}>
              Copy history as text
            </Button>
            <Button variant="danger" size="sm" onClick={() => setHistory([])} disabled={!history.length}>
              Clear history
            </Button>
          </>
        }
      >
        {history.length === 0 ? (
          <EmptyState>No rolls yet. The last {MAX_HISTORY} rolls are kept here.</EmptyState>
        ) : (
          <ol className="dnd-log">
            {history.map((h) => (
              <li key={h.id} className="dnd-log-item">
                <span className="muted dnd-log-time">{new Date(h.at).toLocaleString()}</span>
                <span className="mono dnd-log-expr">{h.expr}</span>
                <span className="dnd-log-rolls">{describeGroups(h.groups)}</span>
                <strong className="dnd-log-total">{h.total}</strong>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel
        title="Stat array (4d6, drop lowest)"
        actions={
          <>
            <span className="muted" role="status">{statMsg}</span>
            <Button variant="ghost" size="sm" onClick={onCopyStats} disabled={!statArray}>
              Copy
            </Button>
            <Button variant="primary" size="sm" onClick={onGenerateStats}>
              Generate stat array
            </Button>
          </>
        }
      >
        {!statArray ? (
          <EmptyState>Generate six scores. Each one rolls 4d6 and drops the lowest die.</EmptyState>
        ) : (
          <div className="stack">
            <ol className="dnd-stat-list">
              {statArray.scores.map((s) => (
                <li key={s.ability} className="dnd-stat-row">
                  <span className="dnd-stat-ability">{s.ability}</span>
                  <span className="dnd-stat-dice">
                    {s.dice.map((v, i) => (
                      <span key={i} className={`dnd-mini ${i === s.dropIndex ? 'is-dropped' : ''}`}>
                        {v}
                      </span>
                    ))}
                  </span>
                  <span className="dnd-stat-score">{s.score}</span>
                  <span className="dnd-stat-mod muted">{formatMod(abilityMod(s.score))}</span>
                </li>
              ))}
            </ol>
            <div className="grid-2">
              <Stat label="Total of six scores" value={statTotal} />
              <Stat label="Total modifiers" value={formatMod(statModTotal)} />
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
