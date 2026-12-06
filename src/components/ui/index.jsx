import { useEffect, useRef, useState } from 'react';
import { buildShareUrl, readSharedPayload } from '../../lib/share.js';
import { copyText } from '../../lib/export.js';

export function Button({ variant = 'default', size, className = '', type = 'button', ...rest }) {
  const cls = ['btn', variant !== 'default' && `btn-${variant}`, size === 'lg' && 'btn-lg', size === 'sm' && 'btn-sm', className]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={cls} {...rest} />;
}

export function Field({ label, hint, htmlFor, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

export function Input({ className = '', ...rest }) {
  return <input className={`input ${className}`} {...rest} />;
}

export function Textarea({ className = '', rows = 8, ...rest }) {
  return <textarea className={`textarea ${className}`} rows={rows} {...rest} />;
}

export function Select({ className = '', children, ...rest }) {
  return (
    <select className={`input ${className}`} {...rest}>
      {children}
    </select>
  );
}

/** Switch-style toggle. */
export function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <label className={`toggle ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-label">{label}</span>
    </label>
  );
}

/** Segmented control for picking one of a few options. */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => {
        const v = typeof opt === 'string' ? opt : opt.value;
        const text = typeof opt === 'string' ? opt : opt.label;
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            className={`segmented-item ${active ? 'is-active' : ''}`}
            onClick={() => onChange(v)}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

export function Panel({ title, actions, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel-header">
          {title && <h2 className="panel-title">{title}</h2>}
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function EmptyState({ children }) {
  return <div className="empty-state muted">{children}</div>;
}

/**
 * Copies a share URL that encodes `data` into the hash for `toolId`.
 * Works with the tool's own state; no backend involved.
 */
export function ShareButton({ toolId, data, label = 'Share Link', disabled = false }) {
  const [status, setStatus] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    const url = buildShareUrl(toolId, data);
    const ok = await copyText(url);
    setStatus(ok ? 'Link copied' : 'Copy failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(''), 2000);
  };

  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={onClick} disabled={disabled} title="Copy a link that restores this state">
      {status || label}
    </button>
  );
}

/** Decoded share payload for this tool if the page was opened from a share link. Read once on mount. */
export function useSharedPayload(toolId) {
  const [payload] = useState(() => readSharedPayload(toolId));
  return payload;
}
