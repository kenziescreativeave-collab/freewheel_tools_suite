import { describe, expect, it, vi, afterEach } from 'vitest';
import { parseCommentLines } from '../src/lib/commentParser.js';
import { buildEntries } from '../src/lib/commentEntries.js';
import { BLOCKED_MESSAGE, LinkFetchError, fetchLinkComments } from '../src/lib/commentImport.js';

describe('parseCommentLines', () => {
  it('parses @name- comment lines and extracts mentions', () => {
    const [a, b] = parseCommentLines('@jane_doe- Love this @alex @sam.k\n@alex: So excited');
    expect(a.author).toBe('jane_doe');
    expect(a.text).toBe('Love this @alex @sam.k');
    expect(a.mentions).toEqual(['@alex', '@sam.k']);
    expect(b.author).toBe('alex');
    expect(b.text).toBe('So excited');
    expect(b.mentions).toEqual([]);
  });

  it('keeps lines without a separator using the first @username as author', () => {
    const [row] = parseCommentLines('@jo count me in @alex');
    expect(row.author).toBe('jo');
    expect(row.text).toBe('count me in @alex');
    expect(row.mentions).toEqual(['@alex']);
  });

  it('never drops a non-empty line and skips blank ones', () => {
    const rows = parseCommentLines('\n  \n@hello- hi\n@solo');
    expect(rows.map((r) => r.author)).toEqual(['hello', 'solo']);
    expect(rows.map((r) => r.lineNo)).toEqual([3, 4]);
  });

  it('parses raw Instagram copy, stripping clutter and pairing name with comment', () => {
    const raw = [
      'jane_doe',
      'Love this @alex @sam.k',
      '2h',
      'Reply',
      'See translation',
      'alex_b',
      'So excited',
      '1w',
      'Edited',
      '1 like',
      'sam.k',
      'Count me in!',
      '5h',
      '2 likes',
      'Reply',
    ].join('\n');
    const rows = parseCommentLines(raw);
    expect(rows.map((r) => [r.author, r.text])).toEqual([
      ['jane_doe', 'Love this @alex @sam.k'],
      ['alex_b', 'So excited'],
      ['sam.k', 'Count me in!'],
    ]);
    expect(rows[0].mentions).toEqual(['@alex', '@sam.k']);
    expect(rows[0].lineNo).toBe(1);
    expect(rows[1].lineNo).toBe(6);
  });

  it('lets explicit single-line entries win over pairing', () => {
    const rows = parseCommentLines('jane\n@alex- hi @bob');
    expect(rows.map((r) => [r.author, r.text])).toEqual([
      ['jane', ''],
      ['alex', 'hi @bob'],
    ]);
  });

  it('feeds mention tickets into buildEntries', () => {
    const rows = parseCommentLines('@a- hi @b @c\n@a- again @d').map((c) => ({ ...c, platform: 'other' }));
    const { entries } = buildEntries(rows, { dedupe: true, mentionEntries: true });
    expect(entries).toHaveLength(1);
    expect(entries[0].tickets).toBe(1 + 3);
  });

  it('applies phrase, mention, date/time, and per-user limit filters', () => {
    const comments = [
      { id: 'a1', author: 'alex', platform: 'youtube', text: 'Giveaway @brand', publishedAt: '2026-01-10T12:30:00' },
      { id: 'a2', author: 'alex', platform: 'youtube', text: 'Giveaway @brand', publishedAt: '2026-01-10T13:30:00' },
      { id: 'b1', author: 'bob', platform: 'youtube', text: 'Giveaway @someone', publishedAt: '2026-01-10T14:30:00' },
      { id: 'c1', author: 'cara', platform: 'youtube', text: 'Not eligible @brand', publishedAt: '2026-01-10T15:30:00' },
    ];
    const { entries, stats } = buildEntries(comments, {
      dedupe: false,
      keyword: 'giveaway',
      requiredPhrase: 'Giveaway',
      requiredMentions: new Set(['brand']),
      dateAfter: '2026-01-10',
      timeAfter: '13:00',
      maxEntriesPerUser: 1,
    });
    expect(entries.map((entry) => entry.author)).toEqual(['alex']);
    expect(stats.eligibleComments).toBe(1);
  });

  it('filters with date-only without requiring a time', () => {
    const comments = [
      { id: 'before', author: 'a', platform: 'youtube', text: 'hello', publishedAt: '2026-01-09T23:59:00' },
      { id: 'after', author: 'b', platform: 'youtube', text: 'hello', publishedAt: '2026-01-10T00:01:00' },
    ];
    const { entries } = buildEntries(comments, { dateAfter: '2026-01-10' });
    expect(entries.map((entry) => entry.author)).toEqual(['b']);
  });
});

describe('fetchLinkComments', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads Reddit JSON comments through the proxy without a key', async () => {
    const reddit = [
      { data: { children: [] } },
      {
        data: {
          children: [
            {
              kind: 't1',
              data: {
                author: 'jane',
                body: 'Count me in @bob',
                replies: { data: { children: [{ kind: 't1', data: { author: 'bob', body: 'me too', replies: '' } }] } },
              },
            },
          ],
        },
      },
    ];
    const fetchMock = vi.fn(async () => ({ ok: true, text: async () => JSON.stringify(reddit) }));
    vi.stubGlobal('fetch', fetchMock);

    const { platform, comments } = await fetchLinkComments('https://www.reddit.com/r/test/comments/abc/post/');
    expect(platform).toBe('other');
    expect(comments.map((c) => c.author)).toEqual(['jane', 'bob']);
    expect(comments[0].mentions).toEqual(['@bob']);
    expect(fetchMock.mock.calls[0][0]).toContain('api.allorigins.win/raw?url=');
    expect(decodeURIComponent(fetchMock.mock.calls[0][0])).toContain('/r/test/comments/abc/post.json');
  });

  it('throws the friendly fallback when the proxy blocks an Instagram link', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, text: async () => '' })));
    const err = await fetchLinkComments('https://www.instagram.com/p/xyz/').catch((e) => e);
    expect(err).toBeInstanceOf(LinkFetchError);
    expect(err.message).toBe(BLOCKED_MESSAGE);
  });
});
