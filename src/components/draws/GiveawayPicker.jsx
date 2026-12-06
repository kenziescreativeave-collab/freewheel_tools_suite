import { useEffect, useMemo, useRef, useState } from 'react';
import CanvasWheel from '../wheels/CanvasWheel.jsx';
import { PresentationOverlay, PresentationPreview, PreviewList, usePresentation } from '../presentation/Presentation.jsx';
import WheelStage from '../presentation/WheelStage.jsx';
import { Button, EmptyState, Field, Input, Panel, ShareButton, Textarea, Toggle, useSharedPayload } from '../ui/index.jsx';
import { usePersistentState } from '../../lib/storage.js';
import { downloadBlob, printHtml } from '../../lib/export.js';
import './draws.css';

const initialText = '';
function parseEntry(line) {
  const text = line.trim();
  if (!text) return null;
  const tokens = text.split(/\s+/);
  const usernameToken = tokens.find((token) => token.startsWith('@')) || (tokens.length > 1 ? tokens[0] : null);

  const username = usernameToken ? usernameToken.replace(/^@/, '').replace(/[,:;]$/, '') : text;
  return { text, username: username || text };
}
function certificateMarkup({ winner, title, date, total, id }) {
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  return `<div style="position:relative;box-sizing:border-box;width:760px;min-height:440px;margin:auto;padding:56px 48px;text-align:center;overflow:hidden;border:2px solid #ba8b45;border-radius:16px;color:#352517;background:radial-gradient(ellipse at 50% 0%,#fff 0%,#fff8e8 58%,#f6e4be 100%);font-family:Georgia,'Times New Roman',serif"><div style="font-size:24px;color:#a8782d">✦ &nbsp; VERIFIED DRAW &nbsp; ✦</div><div style="font-size:14px;letter-spacing:.2em;text-transform:uppercase;margin-top:18px">Certificate of Winning</div><div style="font-size:42px;font-weight:bold;margin:18px 0;color:#302017">${esc(title)}</div><div style="font-size:17px">Awarded to</div><div style="font-size:38px;font-weight:bold;color:#a32432;margin:14px 0">${esc(winner)}</div><div style="font:16px system-ui;color:#695945">${esc(date)} &nbsp;·&nbsp; ${Number(total)} entries</div><div style="font:12px ui-monospace,monospace;letter-spacing:.12em;margin-top:28px;color:#856b49">CERTIFICATE ID&nbsp; ${esc(id)}</div></div>`;
}
function newCertificateId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export default function GiveawayPicker() {
  const shared = useSharedPayload('giveaway-picker');
  const [savedEntries, setSavedEntries] = usePersistentState('gp.entries', initialText);
  const [entriesText, setEntriesText] = useState(() => typeof shared?.e === 'string' ? shared.e : savedEntries);
  const [dedupe, setDedupe] = usePersistentState('gp.dedupe', true);
  const [filterOn, setFilterOn] = usePersistentState('gp.filter', false);
  const [keyword, setKeyword] = usePersistentState('gp.keyword', '');
  const [removeWinner, setRemoveWinner] = usePersistentState('gp.removeWinner', false);
  const [title, setTitle] = usePersistentState('gp.title', 'Giveaway');
  const [pendingSpin, setPendingSpin] = useState(false);
  const [winner, setWinner] = useState(null);
  const [certificateId, setCertificateId] = useState(newCertificateId);
  const [totalAtPick, setTotalAtPick] = useState(0);
  const poolRef = useRef(null);
  const pres = usePresentation();
  const parsed = useMemo(() => entriesText.split(/\r?\n/).map(parseEntry).filter(Boolean), [entriesText]);
  const filtered = useMemo(() => parsed.filter((entry) => !filterOn || !keyword.trim() || entry.text.toLocaleLowerCase().includes(keyword.trim().toLocaleLowerCase())), [parsed, filterOn, keyword]);
  const eligible = useMemo(() => {
    if (!dedupe) return filtered;
    const seen = new Set();
    return filtered.filter((entry) => {
      const normalized = entry.username.replace(/^@/, '').toLocaleLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }, [filtered, dedupe]);
  const certificate = winner ? { winner: winner.username, title: title.trim() || 'Giveaway', date: new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), total: totalAtPick, id: certificateId } : null;
  const shareData = { e: entriesText, k: keyword, d: dedupe };
  useEffect(() => {
    if (!pendingSpin) return;
    const timer = window.setTimeout(() => {
      const wheel = poolRef.current;
      if (wheel && eligible.length > 1 && !wheel.isSpinning()) {
        wheel.dismissWinner();
        wheel.spin();
      }
      setPendingSpin(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pendingSpin, eligible]);
  const removeEntry = (picked) => {
    const target = picked?.text;
    if (!target) return;
    let removed = false;
    const updated = entriesText.split(/\r?\n/).filter((line) => {
      if (!removed && parseEntry(line)?.text === target) { removed = true; return false; }
      return true;
    }).join('\n');
    setEntriesText(updated);
    setSavedEntries(updated);
  };
  const handleWinner = (segment) => {
    if (!segment) return;
    const picked = eligible[segment.index];
    if (!picked) return;
    setWinner(picked);
    setTotalAtPick(parsed.length);
    setCertificateId(newCertificateId());
    if (removeWinner) removeEntry(picked);
  };
  const nextPick = () => {
    if (!eligible.length) return;
    const wheel = poolRef.current;
    if (wheel && !wheel.isSpinning()) {
      wheel.dismissWinner();
      setPendingSpin(true);
    }
  };
  const downloadCertificate = () => {
    const markup = certificateMarkup(certificate);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:900px;height:560px;display:grid;place-items:center"><div style="width:760px">${markup}</div></div></foreignObject></svg>`;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 560;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff8e8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        if (blob) downloadBlob('giveaway-certificate.png', blob);
      }, 'image/png');
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  };
  const removePickedWinner = () => {
    if (!winner) return;
    setWinner(null);
  };
  return <main className="draw-tool">
    <header className="draw-intro"><div><p className="draw-eyebrow">A fair draw, beautifully finished</p><h2>Giveaway Picker</h2></div><ShareButton toolId="giveaway-picker" data={shareData} label="Share entries" /></header>
    <div className="draw-layout">
      <div className="draw-stack">
        <Panel title="Build your entry pool">
          <Field label="Entries · one per line" htmlFor="gp-entries" hint="Paste names, handles, or social comments. The first @handle on a line is treated as the username.">
            <Textarea id="gp-entries" rows={11} value={entriesText} onChange={(event) => { setEntriesText(event.target.value); setSavedEntries(event.target.value); setWinner(null); }} placeholder={'@rivera Loved this!\n@jamie Count me in\nMorgan'} />
          </Field>
          <div className="draw-checks"><Toggle checked={dedupe} onChange={setDedupe} label="Remove duplicate users" /><Toggle checked={filterOn} onChange={setFilterOn} label="Filter by keyword" />{filterOn && <Field label="Keyword" htmlFor="gp-keyword"><Input id="gp-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="e.g. count me in" /></Field>}<Toggle checked={removeWinner} onChange={setRemoveWinner} label="Remove winner after each pick" /></div>
          <div className="draw-counts"><div className="draw-count"><strong>{parsed.length}</strong><span>Total entries</span></div><div className="draw-count"><strong>{filtered.length}</strong><span>After filters</span></div><div className="draw-count"><strong>{new Set(eligible.map((entry) => entry.username.toLowerCase())).size}</strong><span>Unique eligible</span></div></div>
        </Panel>
        <PresentationPreview
          summary={`${eligible.length} eligible · ${parsed.length} total entries`}
          canPresent={eligible.length > 0}
          onPresent={pres.start}
        >
          <PreviewList
            items={eligible.slice(0, 500).map((entry, index) => ({ key: `${index}-${entry.text}`, primary: entry.username }))}
            empty="No eligible entries yet."
          />
        </PresentationPreview>
        <Panel title="Draw the winner">
          {eligible.length ? <div className="draw-wheel-wrap"><CanvasWheel ref={poolRef} items={eligible.map((entry, index) => ({ label: entry.username, id: String(index) }))} palette="sunset" spinDuration={4200} confetti soundEnabled onFinish={handleWinner} onRemoveWinner={removeWinner ? removePickedWinner : undefined} spinLabel="Spin for a winner" maxSize={430} /></div> : <EmptyState>Add at least one eligible entry to draw a winner.</EmptyState>}
          {winner && <div className="draw-inline" style={{ justifyContent: 'center' }}><Button variant="primary" onClick={nextPick} disabled={eligible.length < 2 && removeWinner}>Pick another</Button>{removeWinner && <span className="muted">Winner is removed from the entry list.</span>}</div>}
        </Panel>
      </div>
      <div className="draw-stack">
        <Panel title="Winner certificate" actions={winner && <div className="draw-inline"><Button size="sm" onClick={downloadCertificate}>Download PNG</Button><Button size="sm" onClick={() => printHtml(certificateMarkup(certificate), 'Giveaway certificate')}>Print</Button></div>}>
          <Field label="Giveaway title" htmlFor="gp-title"><Input id="gp-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Giveaway" /></Field>
          {certificate ? <div className="draw-certificate" aria-live="polite"><div className="draw-cert-mark">✦ &nbsp; WINNER &nbsp; ✦</div><p className="draw-eyebrow" style={{ color: '#856b49', marginTop: '.8rem' }}>Certificate of winning</p><div className="draw-cert-title">{certificate.title}</div><div className="draw-cert-meta">Awarded to</div><div className="draw-cert-name">{certificate.winner}</div><div className="draw-cert-meta">{certificate.date} · {certificate.total} total entries</div><div className="draw-cert-id">CERTIFICATE ID · {certificate.id}</div></div> : <EmptyState>The certificate appears here after the draw.</EmptyState>}
        </Panel>
      </div>
    </div>
    <PresentationOverlay open={pres.presenting} onExit={pres.stop} title="Giveaway Picker">
      <WheelStage
        items={eligible.map((entry, index) => ({ label: entry.username, id: String(index) }))}
        palette="sunset"
        spinLabel="DRAW WINNER"
        onFinish={handleWinner}
        onRemoveWinner={removeWinner ? removePickedWinner : undefined}
      />
    </PresentationOverlay>
  </main>;
}
