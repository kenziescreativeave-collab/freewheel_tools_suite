import { useState } from 'react';
import { EmptyState, Field, Panel, Segmented, Toggle } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { pickOne } from '../../lib/random.js';
import { FANTASY_RACES, FANTASY_RACE_NAMES } from '../../data/fantasyNames.js';
import { CountSelect, FavoritesPanel, GenerateActions, ResultList } from './GeneratorKit.jsx';
import './generators.css';

const MIN_LETTERS = 4;

const letterCount = (s) => s.replace(/[^A-Za-z]/g, '').length;
const hasTriple = (s) => /([a-z])\1\1/i.test(s);
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);

function syllable(shape, table) {
  switch (shape) {
    case 'V':
      return pickOne(table.nuclei);
    case 'VC':
      return pickOne(table.nuclei) + pickOne(table.codas);
    case 'CV':
      return pickOne(table.onsets) + pickOne(table.nuclei);
    case 'CVC':
      return pickOne(table.onsets) + pickOne(table.nuclei) + pickOne(table.codas);
    case 'CVV':
      return pickOne(table.onsets) + pickOne(table.longNuclei);
    default:
      return '';
  }
}

function surname(table) {
  const { roots, suffixes, joiner } = table.surnames;
  const root = capitalize(pickOne(roots));
  const suffix = joiner === ' ' ? capitalize(pickOne(suffixes)) : pickOne(suffixes).toLowerCase();
  return root + joiner + suffix;
}

function generateNames(raceName, withSurname, count) {
  const table = FANTASY_RACES[raceName];
  const out = [];
  const seen = new Set();
  const maxTries = count * 400;
  for (let t = 0; t < maxTries && out.length < count; t++) {
    const given = capitalize(pickOne(table.patterns).map((shape) => syllable(shape, table)).join(''));
    if (letterCount(given) < MIN_LETTERS || hasTriple(given)) continue;

    let name = given;
    if (withSurname) {
      const sur = surname(table);
      if (hasTriple(sur)) continue;
      name = `${given} ${sur}`;
    }

    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export default function FantasyNameGenerator() {
  const [race, setRace] = usePersistentState('fn.race', FANTASY_RACE_NAMES[0]);
  const [withSurname, setWithSurname] = usePersistentState('fn.surname', false);
  const [count, setCount] = usePersistentState('fn.count', 10);
  const [favorites, setFavorites] = usePersistentState('fn.favorites', []);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState('');

  const activeRace = FANTASY_RACE_NAMES.includes(race) ? race : FANTASY_RACE_NAMES[0];

  const generate = () => {
    const list = generateNames(activeRace, withSurname, count);
    setResults(list);
    setNote(list.length < count ? `Only ${list.length} unique names could be built with these settings.` : '');
  };

  const changeRace = (r) => {
    setRace(r);
    setResults([]);
    setNote('');
  };

  const toggleFavorite = (name) => setFavorites((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));

  return (
    <div className="stack">
      <Panel title="Settings">
        <Field label="Race">
          <Segmented label="Race" options={FANTASY_RACE_NAMES} value={activeRace} onChange={changeRace} />
        </Field>
        <div className="grid-2">
          <Field label="Options">
            <Toggle checked={withSurname} onChange={setWithSurname} label="Include surname or clan name" />
          </Field>
          <Field label="Count">
            <CountSelect value={count} onChange={setCount} />
          </Field>
        </div>
      </Panel>

      <Panel
        title={results.length ? `${activeRace} names (${results.length})` : `${activeRace} names`}
        actions={<GenerateActions onGenerate={generate} />}
      >
        {results.length ? (
          <ResultList items={results} favorites={favorites} onToggleFavorite={toggleFavorite} tone="serif" />
        ) : (
          <EmptyState>Pick a race and press Generate.</EmptyState>
        )}
        {note && <p className="gen-note">{note}</p>}
      </Panel>

      <FavoritesPanel
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        onClear={() => setFavorites([])}
        tone="serif"
      />
    </div>
  );
}
