import { useEffect, useRef, useState } from 'react';
import { Button, Panel, Segmented } from '../ui/index.jsx';
import { copyText } from '../../lib/export.js';

export const COUNT_OPTIONS = [5, 10, 20, 50];

export function toggleIn(list, item) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function CountSelect({ value, onChange }) {
  return (
    <Segmented
      label="Results per generation"
      options={COUNT_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
      value={value}
      onChange={onChange}
    />
  );
}

/** Multi-select chip toggles. The last active chip cannot be switched off. */
export function ChipToggles({ label, options, selected, onChange }) {
  const toggle = (opt) => {
    if (selected.includes(opt) && selected.length === 1) return;
    onChange(toggleIn(selected, opt));
  };
  return (
    <div className="gen-chips" role="group" aria-label={label}>
      {options.map((opt) => {
        const on = selected.includes(opt);
        return (
          <button key={opt} type="button" className={`gen-chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggle(opt)}>
            {opt}
          </button>
        );
      })}
    </div>
  );
}

export function GenerateActions({ onGenerate }) {
  return (
    <div className="row">
      <Button variant="primary" onClick={onGenerate}>
        Generate
      </Button>
      <Button onClick={onGenerate}>More</Button>
    </div>
  );
}

function CopyButton({ text }) {
  const [status, setStatus] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    const ok = await copyText(text);
    setStatus(ok ? 'Copied' : 'Failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(''), 1500);
  };

  return (
    <Button variant="ghost" size="sm" className="gen-copy" onClick={onClick} aria-label={`Copy ${text}`}>
      {status || 'Copy'}
    </Button>
  );
}

function FavoriteButton({ text, active, onClick }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={`gen-star ${active ? 'is-on' : ''}`}
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? `Remove ${text} from favorites` : `Add ${text} to favorites`}
      title={active ? 'Remove from favorites' : 'Add to favorites'}
    >
      {active ? '★' : '☆'}
    </Button>
  );
}

/** Rows with text, optional meta node, Copy and Favorite actions. */
export function ResultList({ items, favorites, onToggleFavorite, renderMeta, tone = 'default' }) {
  return (
    <ul className={`gen-list gen-tone-${tone}`} role="list">
      {items.map((item, i) => (
        <li key={item} className="gen-row" style={{ '--i': Math.min(i, 20) }}>
          <span className="gen-text">{item}</span>
          {renderMeta && <span className="gen-meta">{renderMeta(item)}</span>}
          <span className="gen-actions">
            <CopyButton text={item} />
            <FavoriteButton text={item} active={favorites.includes(item)} onClick={() => onToggleFavorite(item)} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function FavoritesPanel({ favorites, onToggleFavorite, onClear, renderMeta, tone }) {
  if (!favorites.length) return null;
  const clear = () => {
    if (window.confirm('Clear all favorites?')) onClear();
  };
  return (
    <Panel
      title={`Favorites (${favorites.length})`}
      actions={
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear all
        </Button>
      }
    >
      <ResultList items={favorites} favorites={favorites} onToggleFavorite={onToggleFavorite} renderMeta={renderMeta} tone={tone} />
    </Panel>
  );
}
