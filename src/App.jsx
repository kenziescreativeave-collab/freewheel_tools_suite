import { lazy, useEffect, useMemo, useState } from 'react';
import Header from './components/app/Header.jsx';
import CategoryTabs from './components/app/CategoryTabs.jsx';
import ToolGrid from './components/app/ToolGrid.jsx';
import ToolWorkspace from './components/app/ToolWorkspace.jsx';
import { CATEGORIES, TOOLS, getTool } from './data/tools.js';
import { usePersistentState } from './lib/storage.js';
import { buildHash, parseHash } from './lib/share.js';

// One lazy component per tool, created once and reused.
const lazyCache = new Map();
function getLazyComponent(tool) {
  if (!lazyCache.has(tool.id)) lazyCache.set(tool.id, lazy(tool.load));
  return lazyCache.get(tool.id);
}

const prefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export default function App() {
  const [theme, setTheme] = usePersistentState('theme', prefersDark() ? 'dark' : 'light');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [route, setRoute] = useState(() => parseHash());

  useEffect(() => {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  }, [theme]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const activeTool = getTool(route.tool);

  const counts = useMemo(() => {
    const c = { all: TOOLS.length };
    TOOLS.forEach((t) => {
      c[t.category] = (c[t.category] || 0) + 1;
    });
    return c;
  }, []);

  const visibleTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      const hay = `${t.name} ${t.description} ${t.keywords}`.toLowerCase();
      return q.split(/\s+/).every((word) => hay.includes(word));
    });
  }, [query, category]);

  const openTool = (id) => {
    window.location.hash = buildHash(id);
    setRoute(parseHash());
    window.scrollTo({ top: 0 });
  };

  const goHome = () => {
    history.pushState(null, '', window.location.pathname + window.location.search);
    setRoute(parseHash());
    window.scrollTo({ top: 0 });
  };

  const ToolComponent = activeTool ? getLazyComponent(activeTool) : null;

  return (
    <div className="app">
      <Header
        query={query}
        onQueryChange={(v) => {
          setQuery(v);
          if (activeTool) goHome();
        }}
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onHome={goHome}
      />

      <main className="app-main">
        {activeTool && ToolComponent ? (
          <ToolWorkspace tool={activeTool} Component={ToolComponent} onBack={goHome} />
        ) : (
          <>
            <section className="hero">
              <h1>Every FateWheel tool, in one place</h1>
              <p className="muted">
                {TOOLS.length} tools for spinning wheels, fair draws, team splits, name generators and dice. Client-side, no sign-up.
              </p>
            </section>
            <CategoryTabs categories={CATEGORIES} active={category} counts={counts} onSelect={setCategory} />
            <ToolGrid tools={visibleTools} onOpen={openTool} />
          </>
        )}
      </main>

      <footer className="app-footer muted">Entries and settings are saved in this browser only.</footer>
    </div>
  );
}
