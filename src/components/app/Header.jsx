export default function Header({ query, onQueryChange, theme, onToggleTheme, onHome }) {
  return (
    <header className="app-header">
      <button type="button" className="brand" onClick={onHome} aria-label="FateWheel tools home">
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M16 16 L16 2 A14 14 0 0 1 28.1 23 Z" fill="var(--accent)" />
          <path d="M16 16 L28.1 23 A14 14 0 0 1 3.9 23 Z" fill="var(--accent-2)" />
          <circle cx="16" cy="16" r="2.5" fill="currentColor" />
        </svg>
        <span className="brand-name">FateWheel</span>
      </button>

      <div className="header-search">
        <input
          type="search"
          className="input search-input"
          placeholder="Search tools…"
          aria-label="Search tools"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
      </div>

      <button
        type="button"
        className="btn btn-ghost theme-toggle"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      >
        {theme === 'dark' ? '☀' : '☾'}
      </button>
    </header>
  );
}
