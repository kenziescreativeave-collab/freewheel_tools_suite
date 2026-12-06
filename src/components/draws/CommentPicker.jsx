import { useMemo, useRef, useState } from 'react';
import CanvasWheel from '../wheels/CanvasWheel.jsx';
import { Button, EmptyState, Field, Input, Panel, Segmented, Select, Stat, Textarea, Toggle } from '../ui/index.jsx';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';
import { normalizeUsername, parseCommentLines } from '../../lib/commentParser.js';
import { PALETTE_KEYS, WHEEL_PALETTES } from '../../lib/palettes.js';
import {
  BLOCKED_MESSAGE,
  LinkFetchError,
  PLATFORMS,
  fetchLinkComments,
  platformMeta,
} from '../../lib/commentImport.js';
import { buildEntries } from '../../lib/commentEntries.js';
import { usePersistentState } from '../../lib/storage.js';
import { weightedPick } from '../../lib/random.js';
import { playDrumroll } from '../../lib/audio.js';
import { fireConfetti } from '../../lib/confetti.js';
import { copyText } from '../../lib/export.js';
import './comments.css';

const MAX_TABLE_ROWS = 500;
const clip = (text, max = 60) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text || '');

export default function CommentPicker() {
  const [source, setSource] = useState('paste');

  // Tab 1: Paste comments (offline)
  const [pasteText, setPasteText] = usePersistentState('cp.pasteText', '');
  const [pastePlatform, setPastePlatform] = usePersistentState('cp.pastePlatform', 'instagram');

  // Tab 2: Fetch from link (no API key)
  const [url, setUrl] = useState('');
  const [sources, setSources] = usePersistentState('cp.sources', []);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const abortRef = useRef(null);

  // Entry rules
  const [platformIds, setPlatformIds] = usePersistentState('cp.platforms', []);
  const [dedupe, setDedupe] = usePersistentState('cp.dedupe', true);
  const [mentionEntries, setMentionEntries] = usePersistentState('cp.mentionEntries', false);
  const [minMentions, setMinMentions] = usePersistentState('cp.minMentions', 0);
  const [keyword, setKeyword] = usePersistentState('cp.keyword', '');
  const [dateAfter, setDateAfter] = usePersistentState('cp.dateAfter', '');
  const [timeAfter, setTimeAfter] = usePersistentState('cp.timeAfter', '');
  const [requiredPhrase, setRequiredPhrase] = usePersistentState('cp.requiredPhrase', '');
  const [requiredFollow, setRequiredFollow] = usePersistentState('cp.requiredFollow', '');
  const [alternateAccounts, setAlternateAccounts] = usePersistentState('cp.alternateAccounts', '');
  const [maxEntriesPerUser, setMaxEntriesPerUser] = usePersistentState('cp.maxEntriesPerUser', 0);
  const [maxWinners, setMaxWinners] = usePersistentState('cp.maxWinners', 1);
  const [backupWinners, setBackupWinners] = usePersistentState('cp.backupWinners', 0);
  const [palette, setPalette] = usePersistentState('cp.palette', 'classic');
  const [brandColors, setBrandColors] = usePersistentState('cp.brandColors', []);
  const [displayName, setDisplayName] = usePersistentState('cp.displayName', '');
  const [excludeText, setExcludeText] = usePersistentState('cp.exclude', '');
  const [removed, setRemoved] = usePersistentState('cp.removed', []);
  const [history, setHistory] = usePersistentState('cp.history', []);

  const [winner, setWinner] = useState(null);
  const [drawWinners, setDrawWinners] = useState([]);
  const wheelRef = useRef(null);
  const pres = usePresentation();

  const pasted = useMemo(
    () =>
      parseCommentLines(pasteText).map((c) => ({
        ...c,
        platform: pastePlatform,
        id: `p${c.lineNo}`,
      })),
    [pasteText, pastePlatform],
  );

  const allComments = useMemo(() => [...pasted, ...sources.flatMap((s) => s.comments)], [pasted, sources]);

  const platformCounts = useMemo(() => {
    const counts = {};
    allComments.forEach((c) => {
      counts[c.platform] = (counts[c.platform] || 0) + 1;
    });
    return counts;
  }, [allComments]);

  const platformSet = useMemo(() => new Set(platformIds), [platformIds]);
  const excludeSet = useMemo(
    () => new Set(`${excludeText},${alternateAccounts}`.split(',').map(normalizeUsername).filter(Boolean)),
    [excludeText, alternateAccounts],
  );
  const requiredMentionSet = useMemo(
    () => new Set(requiredFollow.split(',').map(normalizeUsername).filter(Boolean)),
    [requiredFollow],
  );
  const removedSet = useMemo(() => new Set(removed), [removed]);
  const wheelPalette = useMemo(() => {
    const baseColors = Array.isArray(palette) ? palette : (WHEEL_PALETTES[palette] || WHEEL_PALETTES.classic).colors;
    return brandColors.length ? [...brandColors, ...baseColors].slice(0, 8) : baseColors;
  }, [brandColors, palette]);
  const winnerCount = Math.max(1, Math.min(100, Number(maxWinners) || 1));
  const totalDrawCount = Math.max(winnerCount, Math.min(100, winnerCount + (Number(backupWinners) || 0)));

  const { entries, stats } = useMemo(
    () =>
      buildEntries(allComments, {
        platforms: platformSet,
        keyword,
        requiredPhrase,
        requiredMentions: requiredMentionSet,
        dateAfter,
        timeAfter,
        maxEntriesPerUser,
        exclude: excludeSet,
        minMentions: Math.max(0, Number(minMentions) || 0),
        dedupe,
        mentionEntries,
        removed: removedSet,
      }),
    [allComments, platformSet, keyword, requiredPhrase, requiredMentionSet, dateAfter, timeAfter, maxEntriesPerUser, excludeSet, minMentions, dedupe, mentionEntries, removedSet],
  );

  const availableEntries = useMemo(
    () => entries.filter((entry) => !drawWinners.some((picked) => normalizeUsername(picked.author) === normalizeUsername(entry.author))),
    [entries, drawWinners],
  );

  const wheelItems = useMemo(
    () =>
      entries.map((e) => ({
        id: e.key,
        label: `@${e.author} · ${platformMeta(e.platform).short}`,
        weight: e.tickets,
      })),
    [entries],
  );

  const recordWinners = (pickedEntries) => {
    const selected = pickedEntries.map((entry) => ({ key: entry.key, author: entry.author, platform: entry.platform }));
    setDrawWinners(selected);
    setWinner(selected[0] || null);
    if (selected.length) {
    setHistory((prev) => [
        ...selected.map((w, index) => ({ ...w, role: index < winnerCount ? 'winner' : 'backup', date: new Date().toLocaleString() })),
        ...prev,
      ].slice(0, 25));
    }
    return selected;
  };

  const onWheelFinish = (segment) => {
    const entry = entries.find((e) => e.key === segment.id);
    if (!entry) return;
    const pool = entries.filter((candidate) => normalizeUsername(candidate.author) !== normalizeUsername(entry.author));
    const picked = [entry];
    while (picked.length < totalDrawCount && pool.length) {
      const next = weightedPick(pool, (e) => e.tickets);
      if (!next) break;
      picked.push(next);
      const author = normalizeUsername(next.author);
      for (let i = pool.length - 1; i >= 0; i--) {
        if (normalizeUsername(pool[i].author) === author) pool.splice(i, 1);
      }
    }
    recordWinners(picked);
  };

  const removeEntry = (key) => {
    setRemoved((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setWinner((w) => (w && w.key === key ? null : w));
    setDrawWinners((prev) => prev.filter((w) => w.key !== key));
  };

  const quickPick = () => {
    const pool = [...availableEntries];
    const picked = [];
    while (picked.length < totalDrawCount && pool.length) {
      const next = weightedPick(pool, (e) => e.tickets);
      if (!next) break;
      picked.push(next);
      pool.splice(pool.findIndex((candidate) => candidate.key === next.key), 1);
    }
    if (!picked.length) return;
    recordWinners(picked);
    fireConfetti();
  };

  const togglePlatform = (id) => {
    setPlatformIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const runFetch = async () => {
    setMessage({ type: '', text: '' });
    const controller = new AbortController();
    abortRef.current = controller;
    setImporting(true);
    setMessage({ type: 'info', text: 'Fetching comments…' });
    try {
      const { platform, comments } = await fetchLinkComments(url, { signal: controller.signal });
      const id = url.trim();
      setSources((prev) => [
        ...prev.filter((s) => s.id !== id),
        { id, url: id, platform, fetchedAt: new Date().toISOString(), comments },
      ]);
      setMessage({ type: 'ok', text: `Imported ${comments.length} comments.` });
      setUrl('');
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessage({ type: 'info', text: 'Fetch cancelled.' });
      } else {
        // Blocked, empty, or unreadable: switch to the paste flow without surfacing an error.
        setMessage({ type: 'info', text: err instanceof LinkFetchError ? err.message : BLOCKED_MESSAGE });
        setSource('paste');
      }
    } finally {
      setImporting(false);
      abortRef.current = null;
    }
  };

  const removeSource = (id) => setSources((prev) => prev.filter((s) => s.id !== id));

  const pastePlaceholder = `One comment per line: @name- comment (@mention)\n\n@jane_doe- Love this, count me in! @alex @sam\n@alex_b: So excited\n@sam.k Tagging my friend @jo`;

  return (
    <div className="cp-layout">
      <div className="cp-left">
        <Panel title="1. Add comments">
          <Segmented
            label="Comment source"
            options={[
              { value: 'paste', label: 'Paste Comments' },
              { value: 'link', label: 'Fetch from Link' },
            ]}
            value={source}
            onChange={setSource}
          />

          {source === 'link' ? (
            <div className="stack cp-section">
              <Field label="Public post link" htmlFor="cp-url" hint="No API key or login. Works best with public pages and Reddit. Instagram and TikTok usually block this; paste instead.">
                <Input
                  id="cp-url"
                  type="url"
                  placeholder="https://www.reddit.com/r/.../comments/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !importing && runFetch()}
                />
              </Field>
              <div className="row">
                <Button variant="primary" onClick={runFetch} disabled={importing || !url.trim()}>
                  {importing ? 'Fetching…' : 'Fetch comments'}
                </Button>
                {importing && (
                  <Button variant="ghost" onClick={() => abortRef.current?.abort()}>
                    Cancel
                  </Button>
                )}
              </div>
              {message.text && <p className={`cp-msg cp-msg-${message.type}`}>{message.text}</p>}

              {sources.length > 0 && (
                <ul className="cp-sources">
                  {sources.map((s) => (
                    <li key={s.id}>
                      <span className="badge">{platformMeta(s.platform).short}</span>
                      <span className="cp-source-text">{s.comments.length} comments · {s.url}</span>
                      <Button size="sm" variant="ghost" onClick={() => removeSource(s.id)}>
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="stack cp-section">
              <div className="row">
                <Field label="Platform of this paste" htmlFor="cp-paste-platform" className="cp-inline-field">
                  <Select id="cp-paste-platform" value={pastePlatform} onChange={(e) => setPastePlatform(e.target.value)}>
                    {PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Textarea
                aria-label="Pasted comments"
                rows={10}
                placeholder={pastePlaceholder}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div className="row">
                <Button
                  onClick={async () => {
                    try {
                      setPasteText(await navigator.clipboard.readText());
                    } catch {
                      setMessage({ type: 'error', text: 'Clipboard access was blocked. Paste manually.' });
                    }
                  }}
                >
                  Paste from clipboard
                </Button>
                <Button variant="ghost" onClick={() => setPasteText('')} disabled={!pasteText}>
                  Clear
                </Button>
              </div>
              {message.text && source === 'paste' && <p className={`cp-msg cp-msg-${message.type}`}>{message.text}</p>}
            </div>
          )}
        </Panel>

        <PresentationPreview
          summary={`${entries.length} entries · ${stats.totalTickets} tickets`}
          canPresent={entries.length > 0}
          onPresent={pres.start}
        >
          <PreviewList
            items={entries.slice(0, MAX_TABLE_ROWS).map((e) => ({
              key: e.key,
              primary: `@${e.author}`,
              secondary: clip(e.sample),
              badge: e.tickets,
            }))}
            empty="No eligible entries yet."
          />
        </PresentationPreview>

        <Panel title="2. Filters & winners">
          <div className="stack cp-settings">
            <div className="cp-winner-settings">
              <Field label="Number of winners" htmlFor="cp-winner-count">
                <Input id="cp-winner-count" type="number" min={1} max={100} value={maxWinners} onChange={(e) => setMaxWinners(e.target.value)} />
              </Field>
              <Field label="Backup winners" htmlFor="cp-backup-count">
                <Input id="cp-backup-count" type="number" min={0} max={99} value={backupWinners} onChange={(e) => setBackupWinners(e.target.value)} />
              </Field>
            </div>
            <div className="cp-settings-note">{dedupe ? 'No duplicate winners' : 'A user can win more than once unless limited below.'}</div>

              <div>
                <div className="field-label">Platforms</div>
                <div className="cp-chips" role="group" aria-label="Filter by platform">
                  <button type="button" className={`cp-chip ${platformIds.length === 0 ? 'is-active' : ''}`} onClick={() => setPlatformIds([])} aria-pressed={platformIds.length === 0}>All ({allComments.length})</button>
                  {PLATFORMS.filter((p) => p.id !== 'other' || platformCounts.other).map((p) => (
                    <button key={p.id} type="button" className={`cp-chip ${platformSet.has(p.id) ? 'is-active' : ''}`} onClick={() => togglePlatform(p.id)} aria-pressed={platformSet.has(p.id)}>{p.label} ({platformCounts[p.id] || 0})</button>
                  ))}
                </div>
              </div>
              <div className="cp-toggles">
                <Toggle checked={dedupe} onChange={setDedupe} label="No duplicate winners" />
              <Toggle checked={mentionEntries} onChange={setMentionEntries} label="1 extra entry per @mention" />
            </div>

            <div>
              <div className="field-label">How entries are counted</div>
              <div className="cp-chips" role="group" aria-label="How entries are counted">
                {[
                  ['unique', 'Per person', true],
                  ['comment', 'Per comment', false],
                ].map(([id, label, isUnique]) => (
                  <button key={id} type="button" className={`cp-chip ${dedupe === isUnique ? 'is-active' : ''}`} aria-pressed={dedupe === isUnique} onClick={() => setDedupe(isUnique)}>{label}</button>
                ))}
              </div>
              <p className="muted cp-hint">100 comments from 50 people becomes 50 entries when deduplicated. Use one entry per comment to keep all 100.</p>
            </div>

            <details className="cp-advanced" open>
              <summary>Advanced filters</summary>
              <div className="stack cp-advanced-content">
                <Field label={`Minimum @mentions in comment: ${Math.max(0, Number(minMentions) || 0)}`} htmlFor="cp-min">
                  <Input id="cp-min" type="number" min={0} value={minMentions} onChange={(e) => setMinMentions(e.target.value)} />
                </Field>
                <p className="muted cp-hint">Respect entries per user. More than 50 duplicates may require logged friends.</p>
                <Field label="Must contain keyword" htmlFor="cp-keyword" hint="Comments containing this word or phrase are required.">
                  <Input id="cp-keyword" placeholder="e.g. giveaway" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
                </Field>
                <Field label="Required phrase" htmlFor="cp-required-phrase" hint="Only comments containing the phrase exactly are included.">
                  <Input id="cp-required-phrase" placeholder="e.g. @yourname" value={requiredPhrase} onChange={(e) => setRequiredPhrase(e.target.value)} />
                </Field>
                <Field label="Accounts winners must mention (comma-separated)" htmlFor="cp-required-follow" hint="Each comment must mention all listed accounts.">
                  <Input id="cp-required-follow" placeholder="@yourbrand, @host" value={requiredFollow} onChange={(e) => setRequiredFollow(e.target.value)} />
                </Field>
                <Field label="Only comments after" htmlFor="cp-date-after" hint="Comments posted before this date won't count. Imported comments only; pasted comments have no dates.">
                  <Input id="cp-date-after" type="date" value={dateAfter} onChange={(e) => setDateAfter(e.target.value)} />
                </Field>
                <Field label="Only comments after (local time)" htmlFor="cp-local-time" hint="Imported comments need a timestamp; paste comments do not have one.">
                  <Input id="cp-local-time" type="time" value={timeAfter} onChange={(e) => setTimeAfter(e.target.value)} />
                </Field>
                <Field label="Exclude usernames (comma-separated)" htmlFor="cp-exclude" hint="Entries from these accounts never count.">
                  <Input id="cp-exclude" placeholder="@brand_account, @host" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} />
                </Field>
                <Field label="Accounts winners must not follow (comma-separated)" htmlFor="cp-alternates" hint="Exclude these account names.">
                  <Input id="cp-alternates" placeholder="@friend, @ghost" value={alternateAccounts} onChange={(e) => setAlternateAccounts(e.target.value)} />
                </Field>
                <Field label="Max entries per user (optional)" htmlFor="cp-user-limit" hint="Only applies when counting per comment.">
                  <Input id="cp-user-limit" type="number" min={0} value={maxEntriesPerUser} onChange={(e) => setMaxEntriesPerUser(e.target.value)} />
                </Field>
                <Field label="Extra entries (Pro)" htmlFor="cp-extra-entries" hint="Create additional entries for selected users.">
                  <Input id="cp-extra-entries" placeholder="Upgrade to Pro to award extra entries" disabled />
                </Field>
              </div>
            </details>

            <div>
              <div className="field-label">Reward / wheel style</div>
              <div className="cp-palettes">
                {PALETTE_KEYS.map((key) => (
                  <button type="button" key={key} className={`cp-palette-card ${palette === key && !brandColors.length ? 'is-active' : ''}`} aria-pressed={palette === key && !brandColors.length} onClick={() => { setPalette(key); setBrandColors([]); }}>
                    <span className="cp-palette-preview" style={{ background: `linear-gradient(135deg, ${WHEEL_PALETTES[key].colors.slice(0, 4).join(', ')})` }} />
                    <span>{WHEEL_PALETTES[key].name}</span>
                  </button>
                ))}
              </div>
              <div className="cp-colors" aria-label="Results branding">
                {['#2563eb', '#7c3aed', '#e11d48', '#059669', '#f97316', '#dc2626', '#0f766e', '#334155'].map((color) => (
                  <button type="button" key={color} className={`cp-color-swatch ${brandColors.includes(color) ? 'is-active' : ''}`} style={{ backgroundColor: color }} aria-label={`Toggle ${color}`} aria-pressed={brandColors.includes(color)} onClick={() => setBrandColors((prev) => prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color])} />
                ))}
              </div>
            </div>
            <Field label="Display name" htmlFor="cp-display-name" hint="Your colors are free to use. Add your name as ‘Presented by…’ on entries and the certificate.">
              <Input id="cp-display-name" placeholder="Your name or brand" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
          </div>
        </Panel>

        <Panel
          title={`Eligible entries (${entries.length})`}
          actions={removed.length > 0 && <Button size="sm" variant="ghost" onClick={() => setRemoved([])}>Restore {removed.length} removed</Button>}
        >
          {entries.length ? (
            <>
              <div className="cp-table-wrap">
                <table className="cp-table">
                  <thead>
                    <tr>
                      <th>Author</th>
                      <th>Platform</th>
                      <th>Tickets</th>
                      <th>Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.slice(0, MAX_TABLE_ROWS).map((e) => (
                      <tr key={e.key}>
                        <td>@{e.author}</td>
                        <td>{platformMeta(e.platform).label}</td>
                        <td>{e.tickets}</td>
                        <td className="cp-sample">{e.sample}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {entries.length > MAX_TABLE_ROWS && (
                <p className="muted cp-hint">Showing first {MAX_TABLE_ROWS}. All {entries.length} entries are in the wheel.</p>
              )}
            </>
          ) : (
            <EmptyState>Paste comments or fetch a link. Eligible entries appear here.</EmptyState>
          )}
        </Panel>
      </div>

      <aside className="cp-right stack">
        <Panel title="Totals">
          <div className="cp-stats">
            <Stat label="Comments loaded" value={allComments.length} />
            <Stat label="Eligible comments" value={stats.eligibleComments} />
            <Stat label="Entries" value={stats.entryCount} />
            <Stat label="Tickets" value={stats.totalTickets} />
          </div>
          <p className="muted cp-hint">
            {dedupe ? 'One entry per user.' : 'One entry per comment.'}{' '}
            {mentionEntries ? 'Each @mention adds a ticket.' : 'Every entry has one ticket.'} Duplicates removed: {stats.duplicatesRemoved}.
          </p>
        </Panel>

        <Panel title="The draw">
          {entries.length >= 2 ? (
            <CanvasWheel
              ref={wheelRef}
              items={wheelItems}
              palette={wheelPalette}
              onSpinStart={() => playDrumroll(2)}
              onFinish={onWheelFinish}
              onRemoveWinner={(segment) => removeEntry(segment.id)}
              spinLabel="Spin for a winner"
              maxSize={430}
            />
          ) : (
            <EmptyState>The wheel appears with at least two entries. Use Quick pick for one.</EmptyState>
          )}
          {displayName && <p className="muted cp-hint">Presented by {displayName}</p>}
          <div className="row cp-actions">
            <Button variant="primary" onClick={quickPick} disabled={!availableEntries.length}>
              Pick {Math.min(totalDrawCount, availableEntries.length)} names
            </Button>
            <Button variant="ghost" onClick={() => { setWinner(null); setDrawWinners([]); wheelRef.current?.dismissWinner(); }} disabled={!drawWinners.length}>
              Clear results
            </Button>
          </div>
          {drawWinners.length > 0 && (
            <ol className="cp-picked-list">
              {drawWinners.map((picked, index) => (
                <li key={picked.key} className={index >= winnerCount ? 'is-backup' : ''}>
                  <span>{index < winnerCount ? `Winner ${index + 1}` : `Backup ${index - winnerCount + 1}`}</span>
                  <strong>@{picked.author}</strong>
                </li>
              ))}
            </ol>
          )}
          {winner && (
            <div className="cp-winner">
              <span className="cp-winner-kicker">Selected · {platformMeta(winner.platform).label}</span>
              <strong>@{winner.author}</strong>
              <div className="row">
                <Button size="sm" onClick={() => copyText(`@${winner.author} (${platformMeta(winner.platform).label})`)}>
                  Copy winner
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setWinner(null); wheelRef.current?.dismissWinner(); }}>
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Recent winners"
          actions={history.length > 0 && <Button size="sm" variant="ghost" onClick={() => setHistory([])}>Clear</Button>}
        >
          {history.length ? (
            <ol className="cp-history">
              {history.map((h, i) => (
                <li key={`${h.date}-${i}`}>
                  <strong>@{h.author}</strong>
                  <span className="badge">{platformMeta(h.platform).short}</span>
                  <time>{h.date}</time>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState>Winners appear here after each draw.</EmptyState>
          )}
        </Panel>
      </aside>

      <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Comment Picker">
        <WheelStage
          items={wheelItems}
          palette={wheelPalette}
          spinLabel="DRAW WINNER"
          onFinish={onWheelFinish}
          onRemoveWinner={(segment) => removeEntry(segment.id)}
        />
      </PresentationOverlay>
    </div>
  );
}
