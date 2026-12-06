import { useEffect, useMemo, useState } from 'react';
import CanvasWheel from './CanvasWheel.jsx';
import { Button, Field, Panel, ShareButton, Textarea, Toggle, useSharedPayload } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { setSoundVolume, playTick, playWin, playDrumroll, playCoinFlip, playDiceRoll } from '../../lib/audio.js';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';
import './StreamerWheel.css';

const TOOL_ID = 'streamer-wheel';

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

const SOUNDBOARD = [
  { label: 'Tick', play: playTick },
  { label: 'Win fanfare', play: playWin },
  { label: 'Drumroll', play: () => playDrumroll(2) },
  { label: 'Coin', play: playCoinFlip },
  { label: 'Dice', play: playDiceRoll },
];

export default function StreamerWheel() {
  const shared = useSharedPayload(TOOL_ID);
  const pres = usePresentation();
  const [raw, setRaw] = usePersistentState('sw.entries', '');
  const [volume, setVolume] = usePersistentState('sw.volume', 60);
  const [duration, setDuration] = usePersistentState('sw.duration', 5);
  const [soundOn, setSoundOn] = usePersistentState('sw.sound', true);
  const [winner, setWinner] = useState(null);

  const entries = useMemo(() => parseLines(raw), [raw]);
  const vol = Math.min(100, Math.max(0, Number(volume) || 0));
  const secs = Math.min(10, Math.max(3, Number(duration) || 5));

  useEffect(() => {
    setSoundVolume(vol / 100);
  }, [vol]);

  useEffect(() => {
    if (shared && Array.isArray(shared.e)) setRaw(shared.e.join('\n'));
    // Hydrate once from the share link on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!winner) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setWinner(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [winner]);

  const removeEntry = (index, label) => {
    setRaw((prev) => removeAt(parseLines(prev), index, label).join('\n'));
    setWinner(null);
  };

  return (
    <div className="sw-root">
      <div className="sw-grid">
        <div className="stack">
          <Panel title="Entries" actions={<span className="badge">{entries.length} in wheel</span>}>
            <Field label="One entry per line" htmlFor="sw-entries">
              <Textarea
                id="sw-entries"
                rows={10}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder={'Chat favourite\nNext game\nSnack run'}
                spellCheck={false}
              />
            </Field>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <Button size="sm" variant="danger" onClick={() => setRaw('')} disabled={!raw}>
                Clear
              </Button>
              <ShareButton toolId={TOOL_ID} data={{ e: entries }} />
            </div>
            <PresentationPreview
              summary={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
              canPresent={entries.length >= 2}
              onPresent={pres.start}
            >
              <PreviewList items={entries.map((label, i) => ({ key: `${i}-${label}`, primary: label }))} />
            </PresentationPreview>
          </Panel>

          <Panel title="Controls">
            <div className="sw-control">
              <label htmlFor="sw-volume" className="field-label">
                Master volume <span className="sw-value">{vol}%</span>
              </label>
              <input
                id="sw-volume"
                className="sw-range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={vol}
                onChange={(e) => setVolume(Number(e.target.value))}
              />
            </div>
            <div className="sw-control">
              <label htmlFor="sw-duration" className="field-label">
                Spin duration <span className="sw-value">{secs.toFixed(1)}s</span>
              </label>
              <input
                id="sw-duration"
                className="sw-range"
                type="range"
                min={3}
                max={10}
                step={0.5}
                value={secs}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
            <Toggle checked={soundOn} onChange={setSoundOn} label="Wheel sounds" />
          </Panel>

          <Panel title="Soundboard">
            <div className="sw-soundboard">
              {SOUNDBOARD.map((s) => (
                <button key={s.label} type="button" className="sw-pad" onClick={s.play}>
                  {s.label}
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <Panel title="Wheel" className="sw-wheel-panel">
          <CanvasWheel
            items={entries}
            palette="neon"
            textColor="#0b0b12"
            borderColor="#0b0b12"
            rimColor="#0b0b12"
            pointerColor="#00f5d4"
            spinLabel="Spin"
            spinDuration={secs * 1000}
            soundEnabled={soundOn}
            volume={vol / 100}
            showBanner={false}
            maxSize={560}
            onFinish={(seg) => setWinner({ label: seg.label, index: seg.index })}
            onRemoveWinner={(seg) => removeEntry(seg.index, seg.label)}
          />
        </Panel>
      </div>

      {winner && (
        <div className="sw-overlay" onClick={(e) => e.target === e.currentTarget && setWinner(null)}>
          <div className="sw-banner" role="alertdialog" aria-modal="true" aria-labelledby="sw-winner-name">
            <div className="sw-kicker">Winner</div>
            <div id="sw-winner-name" className="sw-winner-name">
              {winner.label}
            </div>
            <div className="sw-banner-actions">
              <Button variant="danger" size="lg" onClick={() => removeEntry(winner.index, winner.label)}>
                Remove Winner
              </Button>
              <Button variant="primary" size="lg" onClick={() => setWinner(null)} autoFocus>
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      )}

      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Streamer Wheel">
        <WheelStage
          items={entries}
          palette="neon"
          spinLabel="SPIN"
          onFinish={(seg) => setWinner({ label: seg.label, index: seg.index })}
          onRemoveWinner={(seg) => removeEntry(seg.index, seg.label)}
        />
      </PresentationOverlay>
    </div>
  );
}
