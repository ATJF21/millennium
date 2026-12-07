// π(x) against the smooth guesses x/log x, Li(x) and Riemann's R(x).
// π(x) is exact: primes up to 10^7 are sieved in the browser on first view.

import { useEffect, useState } from 'react';
import { Li, primesUpTo, riemannR } from '~/lib/math/primes';
import { Canvas2D } from '../core/Canvas2D';
import { slider, toggle } from '../core/params';
import { drawAxes, fmt, linear, ticks } from '../core/plot';
import { Scene } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const LIMIT = 10_000_000;

const params = {
  x: slider('x up to', 30, LIMIT, 100, {
    log: true,
    step: 1,
    format: (v) => Math.round(v).toLocaleString('en-US'),
  }),
  xlogx: toggle('x / log x', true),
  li: toggle('Li(x)', true),
  r: toggle('Riemann’s R(x)', false),
};

let primesCache: Uint32Array | null = null;
function usePrimes() {
  const [p, setP] = useState<Uint32Array | null>(primesCache);
  useEffect(() => {
    if (primesCache) return;
    // Defer the ~60 ms sieve so hydration paints first.
    const id = setTimeout(() => {
      primesCache = Uint32Array.from(primesUpTo(LIMIT));
      setP(primesCache);
    }, 30);
    return () => clearTimeout(id);
  }, []);
  return p;
}

/** π(x) by binary search in the sorted prime list. */
function piOf(primes: Uint32Array, x: number): number {
  let lo = 0;
  let hi = primes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (primes[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const xOverLog = (x: number) => x / Math.log(x);

// Predict, then reveal: commit to a guess for π(10^6) before seeing it.
const PI_1E6 = 78498;
function PredictPi() {
  const [pos, setPos] = useState(500); // log-slider position 0..1000 over [10^3, 10^6]
  const [shown, setShown] = useState(false);
  const guess = Math.round(10 ** (3 + (3 * pos) / 1000));
  const pct = (v: number) => `${v >= PI_1E6 ? '+' : '−'}${((Math.abs(v - PI_1E6) / PI_1E6) * 100).toFixed(1)}%`;
  return (
    <div className="predict">
      <p className="predict-q">
        <b>Predict first.</b> Of the numbers up to 1,000,000, how many are prime?
      </p>
      <div className="predict-row">
        <input
          type="range"
          min={0}
          max={1000}
          value={pos}
          disabled={shown}
          aria-label="Your guess for the number of primes below one million"
          aria-valuetext={guess.toLocaleString('en-US')}
          onChange={(e) => setPos(Number(e.target.value))}
        />
        <output className="predict-guess">{guess.toLocaleString('en-US')}</output>
        {shown ? (
          <button type="button" className="btn btn-ghost" onClick={() => setShown(false)}>
            Guess again
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setShown(true)}>
            Reveal
          </button>
        )}
      </div>
      <p className="predict-a" aria-live="polite">
        {shown && (
          <>
            There are <b>78,498</b>. You were off by {pct(guess)}. Gauss’s Li(10⁶) is off by{' '}
            {pct(Li(1e6))}; x/log x by {pct(1e6 / Math.log(1e6))}. Slide to 1,000,000 below to see it.
          </>
        )}
      </p>
    </div>
  );
}

export function PrimeStaircase() {
  return (
    <div>
      <PredictPi />
      <PrimeStaircaseScene />
    </div>
  );
}

function PrimeStaircaseScene() {
  const primes = usePrimes();
  return (
    <Scene
      title="Counting primes"
      params={params}
      aspect={16 / 9}
      mobileAspect={4 / 3.6}
      caption={
        <>
          Up close π(x) is a jagged staircase; zoomed out it hugs a smooth curve, and Gauss’s Li(x)
          is astonishingly close. Roughly speaking, RH says the gap never grows much faster than √x.
        </>
      }
      footnote={<>π(x) is computed exactly by a sieve up to 10^7. Li and R come from their series.</>}
      readout={(ctx) => {
        const X = Math.round(ctx.target.x);
        if (!primes) return <span>sieving primes…</span>;
        const pi = piOf(primes, X);
        const th = theme();
        const rel = (v: number) => `${v - pi >= 0 ? '+' : ''}${fmt(Math.round(v - pi))}`;
        return (
          <>
            <span style={{ color: th.gold }}>
              π({X.toLocaleString('en-US')}) = <b>{pi.toLocaleString('en-US')}</b>
            </span>
            {ctx.target.xlogx && (
              <span style={{ color: th.brown }}>x/log x: {rel(xOverLog(X))}</span>
            )}
            {ctx.target.li && <span style={{ color: th.blue }}>Li: {rel(Li(X))}</span>}
            {ctx.target.r && <span style={{ color: th.teal }}>R: {rel(riemannR(X))}</span>}
          </>
        );
      }}
    >
      {({ params: p, width, height }) => {
        const th = theme();
        const X = p.x;
        const pad = { l: 58, r: 16, t: 16, b: 30 };
        const xs = linear([0, X], [pad.l, width - pad.r]);
        const yTop = Li(X) * 1.08;
        const ys = linear([0, yTop], [height - pad.b, pad.t]);

        const draw = (ctx: CanvasRenderingContext2D) => {
          drawAxes(ctx, th, { x: xs, y: ys, xTicks: ticks(0, X, 6), yTicks: ticks(0, yTop, 4) });
          const curve = (f: (x: number) => number, color: string, dash?: number[]) => {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.6;
            if (dash) ctx.setLineDash(dash);
            ctx.beginPath();
            const n = Math.ceil(width - pad.l - pad.r);
            let started = false;
            for (let i = 0; i <= n; i++) {
              const x = Math.max(2, (X * i) / n);
              const px = xs(x);
              const py = ys(f(x));
              if (!started) {
                ctx.moveTo(px, py);
                started = true;
              } else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          };
          if (p.xlogx) curve(xOverLog, th.brown, [5, 4]);
          if (p.li) curve(Li, th.blue);
          if (p.r) curve(riemannR, th.teal);

          if (!primes) return;
          // Staircase: exact steps when they are wider than ~2px, otherwise
          // one vertical segment per pixel column (min to max of π).
          ctx.strokeStyle = th.gold;
          ctx.lineWidth = 2;
          ctx.lineJoin = 'miter';
          ctx.beginPath();
          const count = piOf(primes, X);
          const pxPerUnit = (width - pad.l - pad.r) / X;
          if (count < (width - pad.l - pad.r) / 2) {
            ctx.moveTo(xs(0), ys(0));
            for (let i = 0; i < count; i++) {
              ctx.lineTo(xs(primes[i]), ys(i));
              ctx.lineTo(xs(primes[i]), ys(i + 1));
            }
            ctx.lineTo(xs(X), ys(count));
          } else {
            const n = Math.ceil(width - pad.l - pad.r);
            ctx.moveTo(xs(0), ys(0));
            for (let i = 1; i <= n; i++) {
              const x = i / pxPerUnit;
              ctx.lineTo(xs(x), ys(piOf(primes, x)));
            }
          }
          ctx.stroke();

          // Tick marks for primes along the axis when they're resolvable
          if (count < 400) {
            ctx.fillStyle = alpha(th.gold, 0.6);
            for (let i = 0; i < count; i++) {
              ctx.fillRect(xs(primes[i]) - 0.5, height - pad.b - 5, 1, 5);
            }
          }

          // Legend
          ctx.font = `13px ${th.fontSans}`;
          ctx.textBaseline = 'middle';
          const items: [string, string, boolean][] = [
            [th.gold, 'π(x)', true],
            [th.brown, 'x / log x', p.xlogx],
            [th.blue, 'Li(x)', p.li],
            [th.teal, 'R(x)', p.r],
          ];
          let ly = pad.t + 10;
          for (const [c, label, on] of items) {
            if (!on) continue;
            ctx.fillStyle = c;
            ctx.fillRect(pad.l + 14, ly - 1.5, 16, 3);
            ctx.fillStyle = th.inkMuted;
            ctx.fillText(label, pad.l + 38, ly);
            ly += 20;
          }
        };
        return (
          <Canvas2D
            width={width}
            height={height}
            draw={draw}
            label={`Graph of the prime counting function up to ${Math.round(X)}, compared with smooth approximations.`}
          />
        );
      }}
    </Scene>
  );
}
