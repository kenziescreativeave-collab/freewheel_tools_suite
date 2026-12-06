import { describe, expect, it } from 'vitest';
import { randomInt, pickMany, shuffle, weightedPick } from '../src/lib/random.js';
import { buildHash, decodeData, encodeData, parseHash } from '../src/lib/share.js';

describe('random', () => {
  it('randomInt stays within inclusive bounds', () => {
    for (let i = 0; i < 2000; i++) {
      const v = randomInt(1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
  });

  it('randomInt handles reversed bounds and single values', () => {
    expect(randomInt(5, 5)).toBe(5);
    const v = randomInt(10, 3);
    expect(v).toBeGreaterThanOrEqual(3);
    expect(v).toBeLessThanOrEqual(10);
  });

  it('pickMany without repeats returns distinct items', () => {
    const picked = pickMany([1, 2, 3, 4, 5], 3);
    expect(new Set(picked).size).toBe(3);
  });

  it('shuffle keeps the same members', () => {
    const src = ['a', 'b', 'c', 'd'];
    expect([...shuffle(src)].sort()).toEqual([...src].sort());
  });

  it('weightedPick never selects zero-weight items', () => {
    const items = [
      { id: 'a', weight: 0 },
      { id: 'b', weight: 1 },
    ];
    for (let i = 0; i < 200; i++) expect(weightedPick(items).id).toBe('b');
  });
});

describe('share payloads', () => {
  it('round-trips unicode JSON through base64url', () => {
    const payload = { e: 'Zoë\nJosé 🎉', p: 'neon', n: [1, 2, 3] };
    const encoded = encodeData(payload);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeData(encoded)).toEqual(payload);
  });

  it('returns null for garbage input', () => {
    expect(decodeData('!!!not-valid!!!')).toBeNull();
  });

  it('builds and parses a tool hash', () => {
    const hash = buildHash('team-generator', { m: 'teams', v: 3 });
    expect(hash.startsWith('#tool=team-generator&data=')).toBe(true);
    const parsed = parseHash(hash);
    expect(parsed.tool).toBe('team-generator');
    expect(decodeData(parsed.data)).toEqual({ m: 'teams', v: 3 });
  });
});
