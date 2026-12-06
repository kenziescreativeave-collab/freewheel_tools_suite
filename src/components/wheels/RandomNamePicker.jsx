import { useEffect, useMemo, useState } from 'react';
import CanvasWheel from './CanvasWheel.jsx';
import { Button, EmptyState, Field, Panel, Segmented, ShareButton, Textarea, useSharedPayload } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { shuffle } from '../../lib/random.js';
import { PALETTE_KEYS, WHEEL_PALETTES } from '../../lib/palettes.js';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';

const TOOL_ID = 'random-name-picker';
const HISTORY_LIMIT = 20;

const parseLines = (raw) =>
  String(raw ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

/** Removes the winner at `index`, falling back to the first matching label if the list changed. */
const removeAt = (list, index, label) => {
  const i = list[index] === label ? index : list.indexOf(label);
  return i === -1 ? list : list.filter((_, j) => j !== i);
};

const PALETTE_OPTIONS = PALETTE_KEYS.map((k) => ({ value: k, label: WHEEL_PALETTES[k].name }));

export default function RandomNamePicker() {
  const shared = useSharedPayload(TOOL_ID);
  const pres = usePresentation();
  const [raw, setRaw] = usePersistentState('rnp.entries', '');
  const [palette, setPalette] = usePersistentState('rnp.palette', 'classic');
  const [history, setHistory] = usePersistentState('rnp.history', []);
  const [sortAsc, setSortAsc] = useState(true);

  const entries = useMemo(() => parseLines(raw), [raw]);
  const duplicates = entries.length - new Set(entries).size;
  const log = Array.isArray(history) ? history : [];

  useEffect(() => {
    if (!shared) return;
    if (Array.isArray(shared.e)) setRaw(shared.e.join('\n'));
    if (shared.p && WHEEL_PALETTES[shared.p]) setPalette(shared.p);
    // Hydrate once from the share link on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shuffleList = () => setRaw((prev) => shuffle(parseLines(prev)).join('\n'));

  const sortList = () => {
    setRaw((prev) => {
      const list = parseLines(prev).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
      return (sortAsc ? list : list.reverse()).join('\n');
    });
    setSortAsc((v) => !v);
  };

  const removeDuplicates = () => setRaw((prev) => [...new Set(parseLines(prev))].join('\n'));

  const clearAll = () => setRaw('');

  const onFinish = (seg) => {
    setHistory((h) => [{ name: seg.label, at: Date.now() }, ...(Array.isArray(h) ? h : [])].slice(0, HISTORY_LIMIT));
  };

  const onRemoveWinner = (seg) => {
    setRaw((prev) => removeAt(parseLines(prev), seg.index, seg.label).join('\n'));
  };

  return (
    <div className="stack">
      <div className="grid-2">
        <Panel
          title="Entries"
          actions={<span className="badge">{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>}
        >
          <Field label="One entry per line" htmlFor="rnp-entries" hint={duplicates > 0 ? `${duplicates} duplicate${duplicates === 1 ? '' : 's'} in list` : undefined}>
            <Textarea
              id="rnp-entries"
              rows={12}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={'Ada\nGrace\nLinus'}
              spellCheck={false}
            />
          </Field>
          <div className="row" role="group" aria-label="List tools" style={{ flexWrap: 'wrap', gap: 8 }}>
            <Button size="sm" onClick={shuffleList} disabled={entries.length < 2}>
              Shuffle
            </Button>
            <Button size="sm" onClick={sortList} disabled={entries.length < 2}>
              {sortAsc ? 'Sort A→Z' : 'Sort Z→A'}
            </Button>
            <Button size="sm" onClick={removeDuplicates} disabled={duplicates === 0}>
              Remove duplicates
            </Button>
            <Button size="sm" variant="danger" onClick={clearAll} disabled={!raw}>
              Clear
            </Button>
          </div>
          <PresentationPreview
            summary={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}${duplicates > 0 ? ` · ${duplicates} duplicate${duplicates === 1 ? '' : 's'}` : ''}`}
            canPresent={entries.length >= 2}
            onPresent={pres.start}
          >
            <PreviewList items={entries.map((label, i) => ({ key: `${i}-${label}`, primary: label }))} />
          </PresentationPreview>
        </Panel>

        <Panel
          title="Wheel"
          actions={<ShareButton toolId={TOOL_ID} data={{ e: entries, p: palette }} />}
        >
          <div className="stack">
            <Segmented label="Wheel palette" options={PALETTE_OPTIONS} value={palette} onChange={setPalette} />
            <CanvasWheel
              items={entries}
              palette={palette}
              spinLabel="Spin"
              onFinish={onFinish}
              onRemoveWinner={onRemoveWinner}
            />
          </div>
        </Panel>
      </div>

      <Panel
        title="Winner history"
        actions={
          log.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setHistory([])}>
              Clear history
            </Button>
          )
        }
      >
        {log.length === 0 ? (
          <EmptyState>No winners yet. Spin the wheel to start a history.</EmptyState>
        ) : (
          <ol className="stack" style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
            {log.map((h, i) => (
              <li key={`${h.at}-${i}`} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--border)', padding: '6px 0' }}>
                <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>{h.name}</span>
                <span className="muted" style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                  {new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Random Name Picker">
        <WheelStage
          items={entries}
          palette={palette}
          spinLabel="SPIN"
          onFinish={onFinish}
          onRemoveWinner={onRemoveWinner}
        />
      </PresentationOverlay>
    </div>
  );
}
