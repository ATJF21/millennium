// A challenge frame around a Scene: a goal, a win condition the scene
// reports, a one-line takeaway on success, and Skip. Progress is stored
// per viewer in localStorage (see progress.ts).
//
//   <Challenge chapter="riemann" id="zero-hunter" title=… goal=… takeaway=…>
//     {(api) => <Scene …>{(ctx) => <Inner ctx={ctx} api={api} />}</Scene>}
//   </Challenge>
//
// Inside the scene, call api.win({ score, takeaway }) when the win
// condition holds (e.g. from an effect that reads scene state).

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Burst } from './Burst.tsx';
import { type ProgressEntry, readProgress, writeProgress } from './progress.ts';
import './challenge.css';

export interface ChallengeApi {
  status: 'open' | 'done' | 'skipped';
  win: (opts?: { score?: number; takeaway?: ReactNode }) => void;
  /** Best score recorded in this browser, if any. */
  best?: number;
}

interface Props {
  chapter: string;
  id: string;
  title: string;
  goal: ReactNode;
  takeaway: ReactNode;
  /** Higher is better. Omit for pass/fail challenges. */
  scoreLabel?: string;
  children: (api: ChallengeApi) => ReactNode;
}

export function Challenge({ chapter, id, title, goal, takeaway, scoreLabel, children }: Props) {
  const key = `${chapter}/${id}`;
  const [entry, setEntry] = useState<ProgressEntry | null>(null);
  const [justWon, setJustWon] = useState<{ score?: number; takeaway?: ReactNode } | null>(null);
  const [bursts, setBursts] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  useEffect(() => {
    if (bursts > 0) setShowBurst(true);
  }, [bursts]);

  useEffect(() => {
    setEntry(readProgress()[key] ?? null);
  }, [key]);

  const status: ChallengeApi['status'] = justWon
    ? 'done'
    : entry?.state === 'done'
      ? 'done'
      : entry?.state === 'skipped'
        ? 'skipped'
        : 'open';

  // Idempotent: scenes may report a win from effects on every render.
  const wonScore = useRef<number | null>(null);
  const win = useCallback<ChallengeApi['win']>(
    (opts = {}) => {
      const sc = opts.score ?? 0;
      if (wonScore.current != null && sc <= wonScore.current) return;
      wonScore.current = sc;
      setJustWon((prev) => {
        if (prev && (opts.score ?? 0) <= (prev.score ?? 0)) return prev;
        return opts;
      });
      setBursts((n) => n + 1);
      const prev = readProgress()[key];
      const best = Math.max(prev?.best ?? -Infinity, opts.score ?? -Infinity);
      const next: ProgressEntry = { state: 'done', ...(Number.isFinite(best) ? { best } : {}) };
      writeProgress(key, next);
      setEntry(next);
    },
    [key],
  );

  const skip = () => {
    const next: ProgressEntry = { state: 'skipped' };
    writeProgress(key, next);
    setEntry(next);
  };
  const reopen = () => {
    writeProgress(key, null);
    setEntry(null);
    setJustWon(null);
    wonScore.current = null;
  };

  const api: ChallengeApi = { status, win, best: entry?.best };
  const headingId = `challenge-${chapter}-${id}`;

  return (
    <section className={`challenge challenge-${status}`} aria-labelledby={headingId}>
      {showBurst && <Burst key={bursts} onDone={() => setShowBurst(false)} />}
      <header className="challenge-head">
        <div className="challenge-titles">
          <span className="challenge-kicker">Challenge</span>
          <h4 id={headingId}>{title}</h4>
        </div>
        <div className="challenge-status">
          {status === 'done' && (
            <span className="challenge-pill done">
              ✓ Completed{entry?.best != null && scoreLabel ? ` · best ${entry.best} ${scoreLabel}` : ''}
            </span>
          )}
          {status === 'skipped' && <span className="challenge-pill">Skipped</span>}
          {status === 'open' ? (
            <button type="button" className="btn btn-ghost" onClick={skip}>
              Skip
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={reopen}>
              {status === 'skipped' ? 'Try it' : 'Play again'}
            </button>
          )}
        </div>
      </header>
      {status !== 'skipped' && <p className="challenge-goal">{goal}</p>}
      <div className="challenge-body">{children(api)}</div>
      <div className="challenge-takeaway" aria-live="polite">
        {status === 'done' && (
          <p>
            <span className="challenge-check" aria-hidden="true">
              ✓
            </span>{' '}
            {justWon?.score != null && scoreLabel && (
              <b>
                {justWon.score} {scoreLabel}.{' '}
              </b>
            )}
            {justWon?.takeaway ?? takeaway}
          </p>
        )}
      </div>
    </section>
  );
}
