import { useMemo, useState } from 'react';
import { EmptyState, Field, Panel, Segmented } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { pickMany } from '../../lib/random.js';
import { DOG_NAMES, DOG_STYLES } from '../../data/dogNames.js';
import { ChipToggles, CountSelect, FavoritesPanel, GenerateActions, ResultList } from './GeneratorKit.jsx';
import './generators.css';

const GENDERS = ['Any', 'Male', 'Female'];
const SIZES = ['Any', 'Small', 'Medium', 'Large'];
const SIZE_CODE = { Small: 's', Medium: 'm', Large: 'l' };
const SIZE_LABEL = { s: 'Small', m: 'Medium', l: 'Large', any: 'Any size' };

const BY_NAME = new Map(DOG_NAMES.map((d) => [d.name, d]));

function matchesFilters(dog, { gender, size, styles }) {
  if (!styles.includes(dog.style)) return false;
  if (gender === 'Male' && dog.gender === 'f') return false;
  if (gender === 'Female' && dog.gender === 'm') return false;
  if (size !== 'Any' && dog.size !== SIZE_CODE[size] && dog.size !== 'any') return false;
  return true;
}

const dogTags = (name) => {
  const dog = BY_NAME.get(name);
  if (!dog) return null;
  return (
    <>
      <span className="gen-tag">{dog.style}</span>
      <span className="gen-tag">{SIZE_LABEL[dog.size]}</span>
    </>
  );
};

export default function DogNameGenerator() {
  const [gender, setGender] = usePersistentState('dog.gender', 'Any');
  const [size, setSize] = usePersistentState('dog.size', 'Any');
  const [styles, setStyles] = usePersistentState('dog.styles', DOG_STYLES);
  const [count, setCount] = usePersistentState('dog.count', 10);
  const [favorites, setFavorites] = usePersistentState('dog.favorites', []);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState('');

  const activeStyles = useMemo(() => {
    const valid = styles.filter((s) => DOG_STYLES.includes(s));
    return valid.length ? valid : DOG_STYLES;
  }, [styles]);

  const pool = useMemo(
    () => DOG_NAMES.filter((dog) => matchesFilters(dog, { gender, size, styles: activeStyles })),
    [gender, size, activeStyles],
  );

  const generate = () => {
    const picked = pickMany(pool, count).map((dog) => dog.name);
    setResults(picked);
    if (!pool.length) setNote('No names match these filters. Add a style or change gender or size.');
    else if (pool.length < count) setNote(`Only ${pool.length} names match these filters. Showing all of them.`);
    else setNote('');
  };

  const toggleFavorite = (name) => setFavorites((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));

  return (
    <div className="stack">
      <Panel title="Filters" actions={<span className="gen-count">{pool.length} matching names</span>}>
        <div className="grid-2">
          <Field label="Gender">
            <Segmented label="Gender" options={GENDERS} value={gender} onChange={setGender} />
          </Field>
          <Field label="Size">
            <Segmented label="Size" options={SIZES} value={size} onChange={setSize} />
          </Field>
        </div>
        <Field label="Style" hint="Pick one or more. At least one stays on.">
          <ChipToggles label="Dog name styles" options={DOG_STYLES} selected={activeStyles} onChange={setStyles} />
        </Field>
        <Field label="Count">
          <CountSelect value={count} onChange={setCount} />
        </Field>
      </Panel>

      <Panel
        title={results.length ? `Names (${results.length})` : 'Names'}
        actions={<GenerateActions onGenerate={generate} />}
      >
        {results.length ? (
          <ResultList items={results} favorites={favorites} onToggleFavorite={toggleFavorite} renderMeta={dogTags} />
        ) : (
          <EmptyState>Set your filters and press Generate.</EmptyState>
        )}
        {note && <p className="gen-note">{note}</p>}
      </Panel>

      <FavoritesPanel
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        onClear={() => setFavorites([])}
        renderMeta={dogTags}
      />
    </div>
  );
}
