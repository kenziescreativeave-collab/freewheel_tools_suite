import { useMemo, useRef, useState } from 'react';
import CanvasWheel from '../wheels/CanvasWheel.jsx';
import { Button, EmptyState, Field, Input, Panel, Stat, Textarea, Toggle } from '../ui/index.jsx';
import { countMentions, normalizeUsername, parseComments } from '../../lib/commentParser.js';
import { usePersistentState } from '../../lib/storage.js';
import { pickOne } from '../../lib/random.js';
import { playDrumroll } from '../../lib/audio.js';
import { fireConfetti } from '../../lib/confetti.js';
import { copyText } from '../../lib/export.js';
import './comments.css';

const PLATFORM_NAME = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' };

export default function CommentPickerShell({ platform, title, keywordFilter = true, palette = 'classic' }) {
  const [text, setText] = usePersistentState(`cp.${platform}.text`, '');
  const [removeDuplicates, setRemoveDuplicates] = usePersistentState(`cp.${platform}.dedupe`, true);
  const [excludeText, setExcludeText] = usePersistentState(`cp.${platform}.exclude`, '');
  const [minimumMentions, setMinimumMentions] = usePersistentState(`cp.${platform}.mentions`, 0);
  const [keyword, setKeyword] = usePersistentState(`cp.${platform}.keyword`, '');
  const [history, setHistory] = usePersistentState(`cp.${platform}.history`, []);
  const [winner, setWinner] = useState(null);
  const [notice, setNotice] = useState('');
  const wheelRef = useRef(null);
  const parsed = useMemo(() => parseComments(text, platform), [text, platform]);
  const exclude = useMemo(() => new Set(excludeText.split(',').map(normalizeUsername).filter(Boolean)), [excludeText]);
  const uniqueAuthors = new Set(parsed.map((comment) => normalizeUsername(comment.author))).size;
  const seen = new Set();
  const eligible = parsed.filter((comment) => {
    const author = normalizeUsername(comment.author);
    if (!author || exclude.has(author) || countMentions(comment.raw) < Math.max(0, Number(minimumMentions) || 0)) return false;
    if (keywordFilter && keyword.trim() && !comment.text.toLowerCase().includes(keyword.trim().toLowerCase())) return false;
    if (removeDuplicates && seen.has(author)) return false;
    seen.add(author);
    return true;
  });
  const duplicatesRemoved = Math.max(0, parsed.length - uniqueAuthors);

  const announceWinner = (author) => {
    if (!author) return;
    setWinner(author);
    setHistory((previous) => [{ author, date: new Date().toLocaleString() }, ...previous].slice(0, 30));
    fireConfetti();
  };
  const quickPick = () => announceWinner(pickOne(eligible)?.author);
  const copyWinner = async () => {
    if (!winner) return;
    setNotice(await copyText(`@${winner}`) ? 'Copied' : 'Copy failed');
    window.setTimeout(() => setNotice(''), 1800);
  };
  const pasteClipboard = async () => {
    try { setText(await navigator.clipboard.readText()); setNotice('Pasted'); }
    catch { setNotice('Clipboard access unavailable'); }
    window.setTimeout(() => setNotice(''), 2200);
  };
  const removeWinner = () => {
    if (!winner) return;
    setExcludeText((value) => [...new Set([...value.split(',').map((item) => item.trim()).filter(Boolean), winner])].join(', '));
    setWinner(null);
    wheelRef.current?.dismissWinner();
  };

  return (
    <main className="comment-picker">
      <header className="comment-hero">
        <div className="comment-eyebrow">DRAW STUDIO <span>/</span> {PLATFORM_NAME[platform]}</div>
        <h1>{title}</h1>
        <p>Turn copied comments into a fair, filtered draw.</p>
      </header>
      <div className="comment-grid">
        <div className="comment-left stack">
          <Panel title="01 · Import comments" className="comment-panel">
            <Field label="Paste the comment section" htmlFor={`${platform}-paste`} hint="Copied page text stays in this browser and is never uploaded.">
              <Textarea id={`${platform}-paste`} className="comment-textarea" value={text} onChange={(event) => setText(event.target.value)} placeholder={'username\nYour comment goes here\n2h\nReply'} rows={10} />
            </Field>
            <div className="row comment-actions">
              <Button variant="primary" size="sm" onClick={pasteClipboard}>Paste from clipboard</Button>
              <Button size="sm" onClick={() => { setText(''); setWinner(null); }}>Clear</Button>
              {notice && <span className="comment-notice" role="status">{notice}</span>}
            </div>
          </Panel>
          <Panel title="02 · Entry rules" className="comment-panel">
            <div className="comment-toggles"><Toggle checked={removeDuplicates} onChange={setRemoveDuplicates} label="Remove duplicate users" /></div>
            {keywordFilter && <Field label="Keyword filter" htmlFor={`${platform}-keyword`} hint="Only comments containing this phrase can win."><Input id={`${platform}-keyword`} value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="e.g. count me in" /></Field>}
            <div className="comment-rule-grid">
              <Field label="Exclude usernames" htmlFor={`${platform}-exclude`} hint="Comma-separated"><Input id={`${platform}-exclude`} value={excludeText} onChange={(event) => setExcludeText(event.target.value)} placeholder="account1, account2" /></Field>
              <Field label="Minimum @mentions" htmlFor={`${platform}-mentions`} hint="For tag-a-friend rules"><Input id={`${platform}-mentions`} type="number" min="0" value={minimumMentions} onChange={(event) => setMinimumMentions(Math.max(0, Number(event.target.value) || 0))} /></Field>
            </div>
          </Panel>
          <Panel title="03 · Eligible comments" actions={<span className="badge">{eligible.length} entries</span>} className="comment-panel">
            <div className="comment-stats"><Stat label="Parsed" value={parsed.length} /><Stat label="Unique authors" value={uniqueAuthors} /><Stat label="Duplicates removed" value={duplicatesRemoved} /></div>
            {eligible.length ? <div className="comment-table-wrap"><table className="comment-table"><thead><tr><th>AUTHOR</th><th>COMMENT</th></tr></thead><tbody>{eligible.map((entry, index) => <tr key={`${entry.lineNo}-${index}`}><td>@{entry.author}</td><td>{entry.text}</td></tr>)}</tbody></table></div> : <EmptyState>Paste comments or adjust the entry rules to create eligible entries.</EmptyState>}
          </Panel>
        </div>
        <aside className="comment-right stack">
          <Panel title="The draw" className="comment-wheel-panel">
            {eligible.length ? <>
              <CanvasWheel ref={wheelRef} items={eligible.map((entry, index) => ({ id: `${entry.lineNo}-${index}`, label: `@${entry.author}` }))} palette={palette} onSpinStart={() => playDrumroll(2)} onFinish={(segment) => announceWinner(segment.label.replace(/^@/, ''))} onRemoveWinner={removeWinner} spinLabel="Spin for a winner" maxSize={430} />
              <div className="row comment-pick-actions"><Button variant="primary" onClick={quickPick}>Quick pick</Button><Button variant="ghost" onClick={removeWinner} disabled={!winner}>Remove winner</Button></div>
            </> : <EmptyState>The wheel appears when at least one comment is eligible.</EmptyState>}
            {winner && <div className="comment-winner"><span className="comment-winner-kicker">SELECTED</span><strong>@{winner}</strong><div className="row"><Button size="sm" onClick={copyWinner}>Copy winner</Button><Button size="sm" variant="ghost" onClick={() => { setWinner(null); wheelRef.current?.dismissWinner(); }}>Dismiss</Button></div></div>}
          </Panel>
          <Panel title="Recent winners" className="comment-panel">
            {history.length ? <ol className="comment-history">{history.map((item, index) => <li key={`${item.date}-${index}`}><strong>@{item.author}</strong><time>{item.date}</time></li>)}</ol> : <EmptyState>Winners will appear here after the draw.</EmptyState>}
            {history.length > 0 && <Button size="sm" variant="ghost" onClick={() => setHistory([])}>Clear history</Button>}
          </Panel>
        </aside>
      </div>
    </main>
  );
}
