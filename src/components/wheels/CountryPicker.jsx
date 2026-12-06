import { useEffect, useMemo, useState } from 'react';
import CanvasWheel from './CanvasWheel.jsx';
import { Button, EmptyState, Panel, ShareButton, useSharedPayload } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { COUNTRIES, CONTINENTS } from '../../data/countries.js';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';
import './CountryPicker.css';

const TOOL_ID = 'country-picker';
const BY_CODE = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));
const COUNT_BY_CONTINENT = Object.fromEntries(
  CONTINENTS.map((k) => [k, COUNTRIES.filter((c) => c.continent === k).length]),
);

/** Regional indicator symbols for each letter of an ISO alpha-2 code. */
const flagEmoji = (code) =>
  [...code.toUpperCase()].map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65)).join('');

export default function CountryPicker() {
  const shared = useSharedPayload(TOOL_ID);
  const pres = usePresentation();
  const [continents, setContinents] = usePersistentState('cp.continents', CONTINENTS);
  const [excluded, setExcluded] = usePersistentState('cp.excluded', []);
  const [winnerCode, setWinnerCode] = useState(null);

  const activeContinents = Array.isArray(continents) ? continents : [];
  const excludedCodes = Array.isArray(excluded) ? excluded : [];
  const excludedSet = useMemo(() => new Set(excludedCodes), [excludedCodes]);

  useEffect(() => {
    if (!shared) return;
    if (Array.isArray(shared.c)) setContinents(CONTINENTS.filter((k) => shared.c.includes(k)));
    if (Array.isArray(shared.x)) setExcluded(shared.x.filter((code) => BY_CODE[code]));
    // Hydrate once from the share link on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pool = useMemo(
    () => COUNTRIES.filter((c) => activeContinents.includes(c.continent) && !excludedSet.has(c.code)),
    [activeContinents, excludedSet],
  );

  const toggleContinent = (k) =>
    setContinents((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const next = list.includes(k) ? list.filter((x) => x !== k) : [...list, k];
      return CONTINENTS.filter((x) => next.includes(x));
    });

  const winner = winnerCode ? BY_CODE[winnerCode] : null;

  const removeWinner = () => {
    if (!winner) return;
    setExcluded((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      return list.includes(winner.code) ? list : [...list, winner.code];
    });
    setWinnerCode(null);
  };

  const items = useMemo(() => pool.map((c) => ({ id: c.code, label: c.name })), [pool]);

  return (
    <div className="stack">
      <div className="grid-2">
        <Panel title="Continents">
          <div className="cp-toolbar">
            <Button size="sm" variant="ghost" onClick={() => setContinents([...CONTINENTS])}>
              All
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setContinents([])}>
              None
            </Button>
          </div>
          <fieldset className="cp-continents">
            <legend className="sr-only">Continents to include</legend>
            {CONTINENTS.map((k) => {
              const on = activeContinents.includes(k);
              return (
                <label key={k} className={`cp-check ${on ? 'is-on' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => toggleContinent(k)} />
                  <span className="cp-check-name">{k}</span>
                  <span className="cp-check-count">{COUNT_BY_CONTINENT[k]}</span>
                </label>
              );
            })}
          </fieldset>

          <div className="cp-summary">
            <span className="cp-big">{pool.length}</span>
            <span className="muted">
              {pool.length === 1 ? 'country' : 'countries'} selected
              {excludedCodes.length > 0 && ` · ${excludedCodes.length} removed`}
            </span>
          </div>

          <h3 className="cp-subhead">Selected countries</h3>
          {pool.length === 0 ? (
            <EmptyState>Pick at least one continent.</EmptyState>
          ) : (
            <ul className="cp-list">
              {pool.map((c) => (
                <li key={c.code} className="cp-list-item">
                  <span className="cp-flag" aria-hidden="true">{flagEmoji(c.code)}</span>
                  <span>{c.name}</span>
                </li>
              ))}
            </ul>
          )}
          <PresentationPreview
            summary={`${pool.length} ${pool.length === 1 ? 'country' : 'countries'}`}
            canPresent={pool.length >= 2}
            onPresent={pres.start}
          >
            <PreviewList
              empty="Pick at least one continent."
              items={pool.map((c) => ({ key: c.code, primary: c.name, secondary: c.continent }))}
            />
          </PresentationPreview>
        </Panel>

        <Panel
          title="Wheel"
          actions={<ShareButton toolId={TOOL_ID} data={{ c: activeContinents, x: excludedCodes }} />}
        >
          <div className="stack">
            <CanvasWheel
              items={items}
              palette="ocean"
              spinLabel="Spin"
              showBanner={false}
              maxSize={520}
              onFinish={(seg) => setWinnerCode(seg.id)}
              onRemoveWinner={removeWinner}
            />

            {winner ? (
              <div className="cp-winner" role="status" aria-live="polite">
                <span className="cp-winner-flag" aria-hidden="true">{flagEmoji(winner.code)}</span>
                <div className="cp-winner-body">
                  <div className="cp-winner-kicker">Winner · {winner.continent}</div>
                  <div className="cp-winner-name">{winner.name}</div>
                </div>
                <div className="cp-winner-actions">
                  <Button size="sm" variant="danger" onClick={removeWinner}>
                    Remove Winner
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setWinnerCode(null)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>
      </div>

      <Panel
        title="Removed from pool"
        actions={
          excludedCodes.length > 0 && (
            <Button size="sm" onClick={() => setExcluded([])}>
              Restore all
            </Button>
          )
        }
      >
        {excludedCodes.length === 0 ? (
          <EmptyState>Nothing removed. Winners you remove appear here.</EmptyState>
        ) : (
          <ul className="cp-chips">
            {excludedCodes.map((code) => (
              <li key={code} className="cp-chip">
                <span aria-hidden="true">{flagEmoji(code)}</span> {BY_CODE[code].name}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Country Picker">
        <WheelStage
          items={items}
          palette="ocean"
          spinLabel="SPIN"
          onFinish={(seg) => setWinnerCode(seg.id)}
          onRemoveWinner={removeWinner}
        />
      </PresentationOverlay>
    </div>
  );
}
