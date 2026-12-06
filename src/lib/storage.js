import { useEffect, useState } from 'react';

const PREFIX = 'fwts:';

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* quota or private mode: silently ignore */
  }
}

/** useState backed by localStorage (key is namespaced with "fwts:"). */
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => readStorage(key, initial));
  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);
  return [value, setValue];
}
