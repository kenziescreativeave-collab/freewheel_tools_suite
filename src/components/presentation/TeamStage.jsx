import { useEffect, useState } from 'react';

/**
 * Fullscreen team stage. Renders inside <PresentationOverlay>.
 * Props:
 *  people    string[] of participant names (for the landing count)
 *  teams     null before the first split, else [{ name, members: string[] }]
 *  onGenerate  () => void; the tool computes teams and sets its own result
 *  canGenerate boolean; false disables the button (invalid settings)
 */
export default function TeamStage({ people = [], teams = null, onGenerate, canGenerate = true }) {
  // Bumped on every new split so the card cascade replays from the top.
  const [runId, setRunId] = useState(0);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!teams) return undefined;
    setRunId((n) => n + 1);
    setAnimating(true);
    const t = setTimeout(() => setAnimating(false), 1500);
    return () => clearTimeout(t);
  }, [teams]);

  const generate = () => onGenerate?.();
  const total = people.length;
  const label = teams ? 'Generate Teams Live' : 'Shuffle & Split';

  return (
    <div className="flex h-full w-full flex-col items-center justify-between gap-6 pt-14">
      {!teams ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
          <div className="text-sm font-bold uppercase tracking-[0.35em] text-amber-300">Ready when you are</div>
          <div className="text-[clamp(3rem,10vw,8rem)] font-black leading-none text-white">{total}</div>
          <div className="text-xl text-slate-400">{total === 1 ? 'person' : 'people'} waiting to be split</div>
        </div>
      ) : (
        <div className="w-full min-h-0 flex-1 overflow-y-auto">
          <div key={runId} className="grid h-full w-full auto-rows-min content-center gap-5 [grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))]">
            {teams.map((team, i) => (
              <article
                key={`${runId}-${i}`}
                className="pres-drop flex flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-xl"
                style={{ '--i': i, borderTop: '4px solid var(--accent)' }}
              >
                <header className="mb-3 flex items-baseline justify-between gap-2">
                  <h3 className="m-0 truncate text-2xl font-black text-white">{team.name}</h3>
                  <span className="shrink-0 text-sm font-semibold text-slate-400">{team.members.length}</span>
                </header>
                <ol className="m-0 flex list-none flex-col gap-2 p-0">
                  {team.members.map((m, j) => (
                    <li key={j} className="pres-member truncate rounded-lg bg-slate-800 px-3 py-1.5 text-base text-slate-100" style={{ '--i': i, '--j': j }}>
                      {m}
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={generate}
        disabled={!canGenerate || total === 0 || animating}
        className="pres-split mb-2 rounded-full bg-[var(--accent)] px-12 py-5 text-2xl font-black tracking-widest text-[var(--accent-ink)] shadow-[0_0_60px_-10px_var(--accent)] transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      >
        {animating ? 'SPLITTING…' : label}
      </button>
    </div>
  );
}
