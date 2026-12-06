import { useEffect, useMemo } from 'react';
import CanvasWheel from './CanvasWheel.jsx';
import { Button, EmptyState, Panel, Segmented, ShareButton, useSharedPayload } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';
import './YesNoWheel.css';

const TOOL_ID = 'yes-no-wheel';
const HISTORY_LIMIT = 50;

const ANSWER_COLORS = {
  Yes: '#16a34a',
  No: '#dc2626',
  Maybe: '#d97706',
};

const PRESETS = {
  yesno: { label: 'Yes / No', options: ['Yes', 'No'], palette: ['#16a34a', '#dc2626'] },
  yesnomaybe: { label: 'Yes / No / Maybe', options: ['Yes', 'No', 'Maybe'], palette: ['#16a34a', '#dc2626', '#d97706'] },
};

const PRESET_OPTIONS = Object.keys(PRESETS).map((k) => ({ value: k, label: PRESETS[k].label }));

const pct = (n, total) => (total > 0 ? Math.round((n / total) * 100) : 0);

export default function YesNoWheel() {
  const shared = useSharedPayload(TOOL_ID);
  const pres = usePresentation();
  const [presetKey, setPresetKey] = usePersistentState('ynw.preset', 'yesno');
  const [history, setHistory] = usePersistentState('ynw.history', []);

  const preset = PRESETS[presetKey] ?? PRESETS.yesno;
  const log = Array.isArray(history) ? history : [];

  useEffect(() => {
    if (shared && PRESETS[shared.p]) setPresetKey(shared.p);
    // Hydrate once from the share link on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tally = useMemo(() => {
    const counts = Object.fromEntries(preset.options.map((o) => [o, 0]));
    log.forEach((h) => {
      if (h.answer in counts) counts[h.answer] += 1;
    });
    const total = preset.options.reduce((s, o) => s + counts[o], 0);
    return { counts, total };
  }, [log, preset]);

  const onFinish = (seg) => {
    setHistory((h) => [{ answer: seg.label, at: Date.now() }, ...(Array.isArray(h) ? h : [])].slice(0, HISTORY_LIMIT));
  };

  return (
    <div className="stack">
      <div className="grid-2">
        <Panel
          title="Ask a question"
          actions={<ShareButton toolId={TOOL_ID} data={{ p: presetKey }} />}
        >
          <div className="stack">
            <Segmented label="Answer set" options={PRESET_OPTIONS} value={presetKey} onChange={setPresetKey} />
            <CanvasWheel
              items={preset.options}
              palette={preset.palette}
              textColor="#ffffff"
              spinLabel="Spin"
              onFinish={onFinish}
            />
            <PresentationPreview
              summary={`${preset.options.length} options`}
              canPresent={preset.options.length >= 2}
              onPresent={pres.start}
            >
              <PreviewList items={preset.options.map((o) => ({ key: o, primary: o }))} />
            </PresentationPreview>
          </div>
        </Panel>

        <Panel
          title="Tally"
          actions={
            log.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setHistory([])}>
                Clear history
              </Button>
            )
          }
        >
          <div className="ynw-tally">
            {preset.options.map((o) => (
              <div key={o} className="ynw-tally-row">
                <div className="ynw-tally-head">
                  <span className="ynw-dot" style={{ background: ANSWER_COLORS[o] }} aria-hidden="true" />
                  <span className="ynw-tally-name">{o}</span>
                  <span className="ynw-tally-value">{tally.counts[o]} · {pct(tally.counts[o], tally.total)}%</span>
                </div>
                <div className="ynw-bar" role="presentation">
                  <span style={{ width: `${pct(tally.counts[o], tally.total)}%`, background: ANSWER_COLORS[o] }} />
                </div>
              </div>
            ))}
          </div>
          <p className="muted ynw-note">{tally.total} {tally.total === 1 ? 'answer' : 'answers'} recorded for this set.</p>
        </Panel>
      </div>

      <Panel title="History">
        {log.length === 0 ? (
          <EmptyState>No answers yet. Spin to record one.</EmptyState>
        ) : (
          <ul className="ynw-history">
            {log.map((h, i) => (
              <li key={`${h.at}-${i}`} className="ynw-chip" style={{ background: ANSWER_COLORS[h.answer] ?? 'var(--surface-2)' }}>
                {h.answer}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Yes / No Wheel">
        <WheelStage
          items={preset.options}
          palette={preset.palette}
          spinLabel="SPIN"
          onFinish={onFinish}
        />
      </PresentationOverlay>
    </div>
  );
}
