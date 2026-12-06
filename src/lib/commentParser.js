const NOISE = /^(?:reply|like|edit|translate|view replies?(?:\s*\(\d+\))?|pinned|author|creator|liked by\b.*|\d[\d,.]*\s*(?:likes?|replies?)?|\d+\s*(?:m|h|d|w|mo|y)(?:\s+ago)?|\d+\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?|\d+\s*(?:s|sec|min)\s+ago|like\s*[·•|]\s*reply\b.*)$/i;
const TIME = /^(?:\d+\s*(?:s|sec|min|m|h|d|w|mo|y)(?:\s+ago)?|\d+\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?|\d+\s*days?\s+ago\s*\(edited\))$/i;
const HANDLE = /^@?[\w.]{1,30}$/;

export function normalizeUsername(name) {
  return String(name || '').trim().replace(/^@/, '').toLowerCase();
}

export function countMentions(text) {
  return (String(text || '').match(/@[\w.]+/g) || []).length;
}

const LINE_RE = /^@?([a-zA-Z0-9._-]+)\s*[-:]\s*(.*)$/;
const MENTION_RE = /@[a-zA-Z0-9._-]+/g;
const FIRST_AT_RE = /@([a-zA-Z0-9._-]+)/;

export function extractMentions(text) {
  return String(text || '').match(MENTION_RE) || [];
}

const CLUTTER_RE = /^(?:reply|see translation|edited|\d+\s*(?:s|m|h|d|w|mo|y)|\d+\s+likes?)$/i;
const HANDLE_LINE_RE = /^@?[a-zA-Z0-9._]{1,30}$/;

/**
 * Parses comment paste text in two shapes:
 * 1. Single-line "@name- comment (@mention)" (or "name: comment"), one entry per line.
 * 2. Raw Instagram copy: UI clutter (Reply, See translation, 2d, Edited, 1 like) is stripped,
 *    then each username line is paired with the comment line directly beneath it.
 * A line in neither shape falls back to its first @username as author and the rest as the
 * comment, so no non-empty line is dropped. An explicit single-line entry always wins over
 * a pairing.
 */
export function parseCommentLines(text) {
  const rows = String(text || '').split(/\r?\n/)
    .map((raw, index) => ({ line: raw.trim(), lineNo: index + 1 }))
    .filter(({ line }) => line && !CLUTTER_RE.test(line));

  const out = [];
  const push = (lineNo, author, body) => {
    const cleaned = String(body || '').replace(/\s+/g, ' ').trim();
    out.push({
      id: `l${lineNo}`,
      lineNo,
      author,
      text: cleaned,
      mentions: extractMentions(cleaned),
    });
  };

  for (let i = 0; i < rows.length; i++) {
    const { line, lineNo } = rows[i];
    const m = LINE_RE.exec(line);
    if (m) {
      push(lineNo, m[1], m[2]);
      continue;
    }
    const next = rows[i + 1];
    if (HANDLE_LINE_RE.test(line) && next && !LINE_RE.test(next.line)) {
      push(lineNo, line.replace(/^@/, ''), next.line);
      i += 1;
      continue;
    }
    const at = FIRST_AT_RE.exec(line);
    if (at) {
      push(lineNo, at[1], line.slice(0, at.index) + line.slice(at.index + at[0].length));
    } else {
      const [first, ...rest] = line.split(/\s+/);
      push(lineNo, first, rest.join(' '));
    }
  }
  return out;
}

/** Strip platform UI metadata and inline handles/times; preserve the actual comment wording. */
export function cleanCommentText(str, platform) {
  return String(str || '').split(/\r?\n/).map((line) => line.trim())
    .filter((line) => line && !NOISE.test(line) && !TIME.test(line))
    .map((line) => platform === 'youtube' ? line.replace(/\s+\d+\s+(?:repl(?:y|ies))?$/i, '') : line)
    .join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * The parsers follow the copied comment-page rhythm: a name/handle opens a record,
 * body lines follow, and each platform's relative-time/action rows close it. Blank
 * lines always close records too. Unfamiliar exports fall back to author/body pairs.
 */
export function parseComments(text, platform) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let current = [];
  const flush = () => { if (current.some((line) => line.trim())) blocks.push(current); current = []; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const isTime = TIME.test(line) || /^\d+\s*(?:s|sec|min|m|h|d|w|mo|y)\b/i.test(line);
    if (isTime) { current.push(line); flush(); continue; }
    const authorCandidate = platform === 'youtube'
      ? (HANDLE.test(line) || line.length < 64)
      : platform === 'facebook' ? (line.length < 64 && !/[.!?]$/.test(line))
        : HANDLE.test(line);
    // A recognized bare name starts the next record once a body is underway.
    const hasBody = current.length > 1 && current.some((entry, index) => index > 0 && !NOISE.test(entry));
    if (authorCandidate && hasBody && !NOISE.test(line)) flush();
    current.push(line);
  }
  flush();

  const parsed = [];
  for (const block of blocks) {
    const useful = block.filter((line) => !NOISE.test(line) && !TIME.test(line));
    if (useful.length < 2) continue;
    let author = useful[0];
    let bodyLines = useful.slice(1);
    // YouTube copies often place the @handle directly below the display name.
    if (platform === 'youtube' && useful.length > 2 && HANDLE.test(useful[1]) && useful[1].startsWith('@')) {
      author = useful[1]; bodyLines = useful.slice(2);
    }
    // Ignore a standalone like count / handle metadata row rather than treating it as body.
    const body = cleanCommentText(bodyLines.join(' '), platform);
    if (!body) continue;
    parsed.push({ author: author.trim().replace(/^@/, ''), text: body, raw: block.join('\n'), lineNo: lines.indexOf(block[0]) + 1 });
  }

  // Fallback for pasted exports that have no recognizable platform boundaries.
  if (!parsed.length) {
    const rows = lines.map((line, i) => ({ line: line.trim(), i })).filter(({ line }) => line && !NOISE.test(line) && !TIME.test(line));
    for (let i = 0; i + 1 < rows.length; i += 2) {
      const body = cleanCommentText(rows[i + 1].line, platform);
      if (body) parsed.push({ author: rows[i].line.replace(/^@/, ''), text: body, raw: `${rows[i].line}\n${rows[i + 1].line}`, lineNo: rows[i].i + 1 });
    }
  }
  return parsed;
}
