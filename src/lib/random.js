// Cryptographically secure random helpers. All random selections in the app go through here.

export function randomUint32() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

/** Uniform integer in [min, max] (inclusive), free of modulo bias. */
export function randomInt(min, max) {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  const range = hi - lo + 1;
  if (range <= 1) return lo;
  if (range > 0x100000000) throw new RangeError('randomInt range exceeds 2^32');
  const limit = Math.floor(0x100000000 / range) * range;
  let r;
  do {
    r = randomUint32();
  } while (r >= limit);
  return lo + (r % range);
}

/** Uniform float in [0, 1). */
export function randomFloat() {
  return randomUint32() / 0x100000000;
}

export function pickOne(arr) {
  if (!arr.length) return undefined;
  return arr[randomInt(0, arr.length - 1)];
}

/** Fisher-Yates shuffle returning a new array. */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick n items. Without repeats returns distinct items (capped at arr.length). */
export function pickMany(arr, n, { allowRepeats = false } = {}) {
  if (!arr.length || n <= 0) return [];
  if (allowRepeats) return Array.from({ length: n }, () => pickOne(arr));
  return shuffle(arr).slice(0, Math.min(n, arr.length));
}

/** Weighted pick. items: [{ weight, ... }] or any items with a getWeight function. */
export function weightedPick(items, getWeight = (it) => it.weight ?? 1) {
  const weights = items.map((it) => Math.max(0, Number(getWeight(it)) || 0));
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return undefined;
  let r = randomFloat() * total;
  for (let i = 0; i < items.length; i++) {
    if (r < weights[i]) return items[i];
    r -= weights[i];
  }
  return items[items.length - 1];
}
