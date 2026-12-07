// Challenge: the true staircase is hidden. Using only the explicit-formula
// curve built from k zeros, click where the prime is. Fewer zeros = more
// points. Real zeros, real primes.

import { useEffect, useMemo, useState } from 'react';
import zerosData from '~/data/zeta-zeros.json';
import { psiMain, zeroWave } from '~/lib/math/explicit';
import { primesUpTo, psiSteps } from '~/lib/math/primes';
import { Canvas2D } from '../core/Canvas2D';
import { Challenge, type ChallengeApi } from '../core/Challenge';
import { slider } from '../core/params';
import { clamp, drawAxes, linear, ticks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const GAMMA: number[] = zerosData.gamma;
const WIN_HITS = 3;
const WIDTH = 6; // window width in x
const STEPS = psiSteps(320);
const JUMPS = STEPS.x; // every prime power ≤ 320
// k zeros resolve features of width ≈ 2πx/γ_k, so keep x small enough that a
// few hundred zeros pin the jump (checked: steepest point within ±0.2 of p
// for p ≤ 211 with 200 zeros).
const CANDIDATES = primesUpTo(200).filter((p) => p >= 23);

const params = {
  zeros: slider('Zeros used', 1, 1000, 60, {
    log: true,
    step: 1,
    ease: false,
    format: (v) => String(Math.round(v)),
  }),
};
type P = typeof params;

const pointsFor = (k: number) => Math.max(5, Math.round(100 / Math.sqrt(k)));

function newRound(prev?: number): { p: number; a: number } {
  for (let tries = 0; tries < 500; tries++) {
    const p = CANDIDATES[Math.floor(Math.random() * CANDIDATES.length)];
    if (p === prev) continue;
    const a = p - (1 + Math.random() * (WIDTH - 2));
    // exactly one jump (this prime) in the window, with a little margin
    // and no neighbour within 3, whose blurred step would bleed into the window
    const others = JUMPS.filter(
      (j) => j !== p && ((j > a - 0.4 && j < a + WIDTH + 0.4) || Math.abs(j - p) < 3),
    );
    if (others.length === 0) return { p, a };
  }
  return { p: 53, a: 50.5 };
}

export function PrimeSniper() {
  return (
    <Challenge
      chapter="riemann"
      id="prime-sniper"
      title="Prime sniper"
      scoreLabel="points"
      goal={
        <>
          The true staircase is hidden. Each window holds exactly one prime. Click where it is,
          using only the blue curve built from zeros. Land {WIN_HITS} hits within ±0.5. Fewer zeros
          earn more points.
        </>
      }
      takeaway={<>The zeros alone are enough to locate the primes.</>}
    >
      {(api) => (
        <Scene
          params={params}
          aspect={16 / 7.5}
          mobileAspect={4 / 3.6}
          caption={
            <>
              Tip: the prime is where blue climbs steepest. Click or tap the plot, or use ←/→ then
              Enter.
            </>
          }
          footnote={<>Exact explicit formula with the first k computed zeros.</>}
          readout={(ctx) => (
            <span>points for a hit with {Math.round(ctx.target.zeros)} zeros: {pointsFor(Math.round(ctx.target.zeros))}</span>
          )}
        >
          {(ctx) => <Inner ctx={ctx} api={api} />}
        </Scene>
      )}
    </Challenge>
  );
}

function Inner({ ctx, api }: { ctx: SceneCtx<P>; api: ChallengeApi }) {
  const { width: W, height: H } = ctx;
  const th = theme();
  const k = Math.round(ctx.target.zeros);
  const [round, setRound] = useState(() => newRound());
  const [guess, setGuess] = useState<{ x: number; hit: boolean; pts: number } | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [tally, setTally] = useState({ hits: 0, score: 0, rounds: 0 });

  useEffect(() => {
    setRound(newRound());
    setGuess(null);
    setTally({ hits: 0, score: 0, rounds: 0 });
  }, [ctx.resetCount]);

  const { win } = api;
  useEffect(() => {
    if (tally.hits >= WIN_HITS) win({ score: tally.score });
  }, [tally, win]);

  const pad = { l: 40, r: 16, t: 34, b: 30 };
  const a = round.a;
  const b = round.a + WIDTH;
  const xs = linear([a, b], [pad.l, W - pad.r]);

  const curve = useMemo(() => {
    const n = 360;
    const x = new Float64Array(n + 1);
    const y = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const xi = a + (WIDTH * i) / n;
      let v = psiMain(xi);
      for (let q = 0; q < k; q++) v -= zeroWave(xi, GAMMA[q]);
      x[i] = xi;
      y[i] = v;
    }
    return { x, y };
  }, [a, k]);

  const psiAt = (x: number) => {
    let v = 0;
    for (let i = 0; i < STEPS.x.length && STEPS.x[i] <= x; i++) v = STEPS.psi[i];
    return v;
  };
  let lo = Math.min(psiAt(a), ...curve.y);
  let hi = Math.max(psiAt(b), ...curve.y);
  const m = (hi - lo) * 0.12 + 0.5;
  lo -= m;
  hi += m;
  const ys = linear([lo, hi], [H - pad.b, pad.t]);

  const shoot = (x: number) => {
    if (guess) return;
    const hit = Math.abs(x - round.p) <= 0.5;
    const pts = hit ? pointsFor(k) : 0;
    setGuess({ x, hit, pts });
    setTally((t) => ({ hits: t.hits + (hit ? 1 : 0), score: t.score + pts, rounds: t.rounds + 1 }));
  };
  const next = () => {
    setRound((r) => newRound(r.p));
    setGuess(null);
    setCursor(null);
  };

  const draw = (g: CanvasRenderingContext2D) => {
    drawAxes(g, th, { x: xs, y: ys, xTicks: ticks(a, b, 6), yTicks: ticks(lo, hi, 3), xLabel: 'x' });
    // blue curve
    g.strokeStyle = th.blue;
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < curve.x.length; i++) {
      const X = xs(curve.x[i]);
      const Y = ys(curve.y[i]);
      if (i === 0) g.moveTo(X, Y);
      else g.lineTo(X, Y);
    }
    g.stroke();
    if (guess) {
      // reveal the truth
      g.strokeStyle = th.gold;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(xs(a), ys(psiAt(a)));
      g.lineTo(xs(round.p), ys(psiAt(a)));
      g.lineTo(xs(round.p), ys(psiAt(round.p)));
      g.lineTo(xs(b), ys(psiAt(round.p)));
      g.stroke();
      g.fillStyle = th.gold;
      g.font = `600 13px ${th.fontSans}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(`p = ${round.p}`, xs(round.p), pad.t - 6);
      const c = guess.hit ? th.teal : th.rose;
      g.strokeStyle = c;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(xs(guess.x), pad.t);
      g.lineTo(xs(guess.x), H - pad.b);
      g.stroke();
      g.setLineDash([]);
    } else if (cursor != null) {
      g.strokeStyle = alpha(th.gold, 0.8);
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(xs(cursor), pad.t);
      g.lineTo(xs(cursor), H - pad.b);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = th.gold;
      g.font = `12px ${th.fontSans}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(`x = ${cursor.toFixed(2)}`, xs(cursor), pad.t - 6);
    }
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = `12px ${th.fontSans}`;
    g.fillStyle = th.inkMuted;
    g.fillText(`hits ${tally.hits}/${WIN_HITS} · score ${tally.score}`, pad.l + 4, 8);
  };

  const toX = (e: React.PointerEvent<HTMLCanvasElement>) =>
    clamp(xs.invert(e.clientX - e.currentTarget.getBoundingClientRect().left), a, b);

  return (
    <div style={{ position: 'relative', width: W, height: H }}>
      <Canvas2D
        width={W}
        height={H}
        draw={draw}
        tabIndex={0}
        label={`Window from x = ${a.toFixed(1)} to ${b.toFixed(1)} containing one prime, approximated with ${k} zeros. ${guess ? `The prime was ${round.p}; your guess ${guess.x.toFixed(2)} was a ${guess.hit ? 'hit' : 'miss'}.` : 'Use left and right arrows and Enter to guess.'}`}
        style={{ cursor: guess ? 'default' : 'crosshair' }}
        onPointerMove={(e) => !guess && setCursor(toX(e))}
        onPointerDown={(e) => shoot(toX(e))}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.5 : 0.05;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            setCursor((c) => clamp((c ?? a + WIDTH / 2) + (e.key === 'ArrowLeft' ? -step : step), a, b));
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (guess) next();
            else shoot(cursor ?? a + WIDTH / 2);
          }
        }}
      />
      {guess && (
        <div className="sniper-result" role="status">
          {guess.hit ? `Hit! +${guess.pts} points with ${k} zeros.` : `Miss: the prime was ${round.p}.`}{' '}
          <button type="button" className="btn" onClick={next}>
            Next window
          </button>
        </div>
      )}
    </div>
  );
}
