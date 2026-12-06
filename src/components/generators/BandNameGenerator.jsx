import { useState } from 'react';
import { EmptyState, Field, Panel, Segmented } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { pickOne } from '../../lib/random.js';
import { BAND_GENRES } from '../../data/bandWords.js';
import { CountSelect, FavoritesPanel, GenerateActions, ResultList } from './GeneratorKit.jsx';
import './generators.css';

const GENRE_NAMES = Object.keys(BAND_GENRES);

/** Fills {token} placeholders, avoiding repeats of the same word inside one name where possible. */
function fill(template, banks) {
  const used = new Set();
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const bank = banks[key];
    let word = pickOne(bank);
    for (let i = 0; i < 6 && used.has(word); i++) word = pickOne(bank);
    used.add(word);
    return word;
  });
}

const titleCase = (s) => s.replace(/(^|[\s-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());

function generateBands(genre, count) {
  const { templates, banks } = BAND_GENRES[genre];
  const out = [];
  const seen = new Set();
  const maxTries = count * 300;
  for (let t = 0; t < maxTries && out.length < count; t++) {
    const name = titleCase(fill(pickOne(templates), banks));
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export default function BandNameGenerator() {
  const [genre, setGenre] = usePersistentState('bn.genre', GENRE_NAMES[0]);
  const [count, setCount] = usePersistentState('bn.count', 10);
  const [favorites, setFavorites] = usePersistentState('bn.favorites', []);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState('');

  const activeGenre = GENRE_NAMES.includes(genre) ? genre : GENRE_NAMES[0];

  const generate = () => {
    const list = generateBands(activeGenre, count);
    setResults(list);
    setNote(list.length < count ? `Only ${list.length} unique names could be built for this genre.` : '');
  };

  const changeGenre = (g) => {
    setGenre(g);
    setResults([]);
    setNote('');
  };

  const toggleFavorite = (name) => setFavorites((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));

  return (
    <div className="stack">
      <Panel title="Settings">
        <Field label="Genre">
          <Segmented label="Genre" options={GENRE_NAMES} value={activeGenre} onChange={changeGenre} />
        </Field>
        <Field label="Count">
          <CountSelect value={count} onChange={setCount} />
        </Field>
      </Panel>

      <Panel
        title={results.length ? `${activeGenre} names (${results.length})` : `${activeGenre} names`}
        actions={<GenerateActions onGenerate={generate} />}
      >
        {results.length ? (
          <ResultList items={results} favorites={favorites} onToggleFavorite={toggleFavorite} tone="display" />
        ) : (
          <EmptyState>Pick a genre and press Generate.</EmptyState>
        )}
        {note && <p className="gen-note">{note}</p>}
      </Panel>

      <FavoritesPanel
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        onClear={() => setFavorites([])}
        tone="display"
      />
    </div>
  );
}
