// Platform detection and keyless link fetching. Pages are read through a public CORS proxy.
// Login-walled platforms (Instagram, TikTok, Facebook) usually return no comments, which
// surfaces as a friendly fallback to the paste flow.

import { extractMentions } from './commentParser.js';

export const PLATFORMS = [
  { id: 'instagram', label: 'Instagram', short: 'IG' },
  { id: 'tiktok', label: 'TikTok', short: 'TT' },
  { id: 'youtube', label: 'YouTube', short: 'YT' },
  { id: 'facebook', label: 'Facebook', short: 'FB' },
  { id: 'other', label: 'Other', short: 'OT' },
];

export const platformMeta = (id) => PLATFORMS.find((p) => p.id === id) || PLATFORMS[PLATFORMS.length - 1];

export const BLOCKED_MESSAGE = 'Platform blocked direct link fetch — copy & paste the comments below instead';
export const NO_COMMENTS_MESSAGE = 'No comments found at that link. Copy & paste the comments below instead.';

const PROXY = 'https://api.allorigins.win/raw?url=';
const LOGIN_WALLED = ['instagram', 'tiktok', 'facebook'];

export class LinkFetchError extends Error {}

function toUrl(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
}

/** Returns 'instagram' | 'tiktok' | 'youtube' | 'facebook' | null for a post link. */
export function detectPlatform(url) {
  const u = toUrl(url);
  if (!u) return null;
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') return 'youtube';
  if (host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'fb.watch' || host === 'fb.com') return 'facebook';
  return null;
}

const isReddit = (u) => /(^|\.)reddit\.com$/i.test(u.hostname);

function redditJsonUrl(u) {
  const path = u.pathname.replace(/\/+$/, '');
  return path.endsWith('.json') ? u.href : `${u.origin}${path}.json?raw_json=1`;
}

function pickString(...values) {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function makeComment(author, text, platform, sourceKey, index, publishedAt = '') {
  const body = String(text).replace(/\s+/g, ' ').trim();
  return {
    id: `${sourceKey}#${index}`,
    platform,
    author: String(author).trim().replace(/^@/, ''),
    text: body,
    mentions: extractMentions(body),
    ...(publishedAt ? { publishedAt } : {}),
  };
}

function commentsFromReddit(body, platform, sourceKey) {
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return [];
  }
  const out = [];
  const walk = (children) => {
    for (const child of children || []) {
      const d = child?.kind === 't1' ? child.data : null;
      if (!d) continue;
      if (d.author && d.body && d.author !== '[deleted]') {
        out.push(makeComment(d.author, d.body, platform, sourceKey, out.length, d.created_utc ? new Date(d.created_utc * 1000).toISOString() : ''));
      }
      walk(d.replies?.data?.children);
    }
  };
  walk(data?.[1]?.data?.children);
  return out;
}

/** Walks JSON looking for comment objects, either typed as Comment or nested under a "comment*" key. */
function collectFromJson(node, inComments, visit, depth = 0) {
  if (depth > 12 || !node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((n) => collectFromJson(n, inComments, visit, depth + 1));
    return;
  }
  const isComment = inComments || node['@type'] === 'Comment';
  if (isComment) {
    const author = pickString(
      typeof node.author === 'string' ? node.author : null,
      node.author?.name,
      node.author?.username,
      node.username,
      node.authorName,
      node.user?.name,
      node.user?.username,
    );
    const text = pickString(node.text, node.commentText, node.body, node.content, node.message);
    if (author && text) visit(author, text);
  }
  for (const [key, value] of Object.entries(node)) {
    collectFromJson(value, isComment || /comment/i.test(key), visit, depth + 1);
  }
}

const COMMENT_SEL = '[class*="comment" i], [id*="comment" i]';
const AUTHOR_SEL = '[class*="author" i], [class*="username" i], [class*="user-name" i], a[href*="/user/"]';

function commentsFromHtml(html, platform, sourceKey) {
  const out = [];
  const add = (author, text) => out.push(makeComment(author, text, platform, sourceKey, out.length));
  let doc;
  try {
    doc = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    return out;
  }

  doc.querySelectorAll('script[type="application/ld+json"], script[type="application/json"], script#__NEXT_DATA__').forEach((s) => {
    try {
      collectFromJson(JSON.parse(s.textContent), false, add);
    } catch {
      /* not valid JSON, skip */
    }
  });

  // Visible comment blocks: leaf elements with a comment class and an author element inside.
  doc.querySelectorAll(COMMENT_SEL).forEach((el) => {
    if (el.querySelector(COMMENT_SEL)) return;
    const authorEl = el.querySelector(AUTHOR_SEL);
    const author = authorEl?.textContent?.trim();
    if (!author) return;
    const clone = el.cloneNode(true);
    clone.querySelector(AUTHOR_SEL)?.remove();
    const text = clone.textContent?.trim();
    if (text) add(author, text);
  });
  return out;
}

/**
 * Fetches a public post or page through the CORS proxy and returns its comments.
 * Throws LinkFetchError with a user-facing message when nothing usable comes back.
 */
export async function fetchLinkComments(input, { signal } = {}) {
  const u = toUrl(input);
  if (!u) throw new LinkFetchError('Enter a valid public post link.');
  const platform = detectPlatform(u.href) || 'other';
  const sourceKey = `${u.hostname}${u.pathname}`.replace(/\/+$/, '');
  const target = isReddit(u) ? redditJsonUrl(u) : u.href;
  const fallback = LOGIN_WALLED.includes(platform) ? BLOCKED_MESSAGE : NO_COMMENTS_MESSAGE;

  let res;
  try {
    res = await fetch(`${PROXY}${encodeURIComponent(target)}`, { signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new LinkFetchError(BLOCKED_MESSAGE);
  }
  if (!res.ok) throw new LinkFetchError(BLOCKED_MESSAGE);

  const body = await res.text();
  const comments = isReddit(u)
    ? commentsFromReddit(body, platform, sourceKey)
    : commentsFromHtml(body, platform, sourceKey);
  if (!comments.length) throw new LinkFetchError(fallback);
  return { platform, comments };
}
