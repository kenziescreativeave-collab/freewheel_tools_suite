import { countMentions, normalizeUsername } from './commentParser.js';

/**
 * Turns collected comments into weighted wheel entries.
 *
 * comment: { id, platform, author, authorKey?, text }
 * options:
 *   platforms      Set of platform ids; empty set means all platforms
 *   keyword        case-insensitive substring a comment must contain
 *   exclude        Set of normalized usernames to drop
 *   minMentions    minimum @mentions in a comment
 *   dedupe         one entry per user per platform (default true)
 *   mentionEntries +1 ticket per @mention in the comment
 *   removed        Set of entry keys already removed from the draw
 *
 * Tickets: each entry starts with 1 ticket. With mentionEntries on, every @mention adds one more.
 * With dedupe on, a user's mentions across all their comments are added to their single entry.
 * With dedupe off, each comment is its own entry.
 */
export function buildEntries(comments, options = {}) {
  const {
    platforms = new Set(),
    keyword = '',
    exclude = new Set(),
    minMentions = 0,
    dedupe = true,
    mentionEntries = false,
    removed = new Set(),
    dateAfter = '',
    timeAfter = '',
    requiredPhrase = '',
    requiredMentions = new Set(),
    maxEntriesPerUser = 0,
  } = options;

  const kw = keyword.trim().toLowerCase();
  const required = requiredPhrase.trim().toLowerCase();
  const afterDate = dateAfter ? new Date(timeAfter ? `${dateAfter}T${timeAfter}:00` : `${dateAfter}T00:00:00`) : null;
  const byKey = new Map();
  const userEntryCounts = new Map();
  let eligibleComments = 0;

  for (const c of comments) {
    if (platforms.size && !platforms.has(c.platform)) continue;
    const author = normalizeUsername(c.author);
    if (!author || exclude.has(author)) continue;
    const mentions = Array.isArray(c.mentions) ? c.mentions.length : countMentions(c.text);
    if (mentions < Math.max(0, Number(minMentions) || 0)) continue;
    const commentText = String(c.text || '');
    if (kw && !commentText.toLowerCase().includes(kw)) continue;
    if (required && !commentText.toLowerCase().includes(required)) continue;
    if (requiredMentions.size) {
      const commentMentions = new Set((commentText.match(/@[a-zA-Z0-9._-]+/g) || []).map(normalizeUsername));
      if ([...requiredMentions].some((mention) => !commentMentions.has(mention))) continue;
    }
    const localDate = c.publishedAt ? new Date(c.publishedAt) : null;
    if (afterDate) {
      if (!localDate || Number.isNaN(localDate.valueOf()) || localDate < afterDate) continue;
    } else if (timeAfter) {
      if (!localDate || Number.isNaN(localDate.valueOf())) continue;
      const localMinutes = localDate.getHours() * 60 + localDate.getMinutes();
      const thresholdMinutes = Number(timeAfter.slice(0, 2)) * 60 + Number(timeAfter.slice(3, 5));
      if (localMinutes < thresholdMinutes) continue;
    }

    const ident = c.authorKey || author;
    const key = dedupe ? `${c.platform}:${ident}` : `${c.platform}:${ident}:${c.id}`;
    if (removed.has(key)) continue;
    if (!dedupe && Number(maxEntriesPerUser) > 0 && (userEntryCounts.get(author) || 0) >= Number(maxEntriesPerUser)) continue;

    eligibleComments += 1;
    userEntryCounts.set(author, (userEntryCounts.get(author) || 0) + 1);
    let entry = byKey.get(key);
    if (!entry) {
      entry = { key, platform: c.platform, author: c.author, tickets: 1, comments: 0, sample: c.text };
      byKey.set(key, entry);
    }
    entry.comments += 1;
    if (mentionEntries) entry.tickets += mentions;
  }

  const entries = [...byKey.values()];
  const totalTickets = entries.reduce((sum, e) => sum + e.tickets, 0);
  return {
    entries,
    stats: {
      eligibleComments,
      entryCount: entries.length,
      totalTickets,
      duplicatesRemoved: eligibleComments - entries.length,
    },
  };
}
