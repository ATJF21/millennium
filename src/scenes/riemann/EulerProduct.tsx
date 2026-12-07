// Euler's product: Σ 1/n^s = Π_p 1/(1 − p^−s). Partial sums over integers
// and partial products over primes, both computed exactly, approach the same
// number ζ(s). At s = 1 both diverge, which is Euler's proof that there are
// infinitely many primes.

import { useMemo } from 'react';
import { primesUpTo } from '~/lib/math/primes';
import { zetaReal } from '~/lib/math/zeta';
import { Canvas2D } from '../core/Canvas2D';
import { slider } from '../core/params';
import { drawAxes, linear, logScale, logTicks, ticks } from '../core/plot';
import { Scene } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const NMAX = 10_000;
const params = {
  s: slider('s', 1, 3, 2, { step: 0.01, format: (v) => v.toFixed(2) }),
  n: slider('terms up to N', 2, NMAX, 30, { log: true, step: 1, format: (v) => String(Math.round(v)) }),
};

const PRIMES = primesUpTo(NMAX);

export function EulerProduct() {
  return (
    <Scene
      title="Euler’s bridge from integers to primes"
      params={params}
      aspect={16 / 8.5}
      mobileAspect={4 / 3.8}
      caption={
        <>
          Blue adds 1/n<sup>s</sup> over <i>every</i> whole number. Gold multiplies
          1/(1 − p<sup>−s</sup>) over just the <i>primes</i>. They head for the same value, ζ(s).
          This works because every whole number factors into primes in exactly one way. Slide s
          down to 1: both blow up, which can only happen if there are infinitely many primes.
        </>
      }
      readout={(ctx) => {
        const s = ctx.target.s;
        const N = Math.round(ctx.target.n);
        let sum = 0;
        for (let k = 1; k <= N; k++) sum += Math.pow(k, -s);
        let prod = 1;
        for (const p of PRIMES) {
          if (p > N) break;
          prod /= 1 - Math.pow(p, -s);
        }
        const th = theme();
        return (
          <>
            <span style={{ color: th.blue }}>sum: {sum.toFixed(6)}</span>
            <span style={{ color: th.gold }}>product: {prod.toFixed(6)}</span>
            <span style={{ color: th.teal }}>
              ζ({s.toFixed(2)}) = {s > 1.0001 ? zetaReal(s).toFixed(6) : '∞'}
            </span>
          </>
        );
      }}
    >
      {({ params: p, width, height }) => <EulerView s={p.s} N={p.n} width={width} height={height} />}
    </Scene>
  );
}

function EulerView({ s, N, width, height }: { s: number; N: number; width: number; height: number }) {
  const th = theme();
  const pad = { l: 50, r: 18, t: 18, b: 30 };

  // Partial sums and products at every m ≤ NMAX for this s.
  const { sums, prods } = useMemo(() => {
    const sums = new Float64Array(NMAX + 1);
    const prods = new Float64Array(NMAX + 1);
    let acc = 0;
    let prod = 1;
    let pi = 0;
    for (let m = 1; m <= NMAX; m++) {
      acc += Math.pow(m, -s);
      sums[m] = acc;
      if (PRIMES[pi] === m) {
        prod /= 1 - Math.pow(m, -s);
        pi++;
      }
      prods[m] = prod;
    }
    return { sums, prods };
  }, [s]);

  const xs = logScale([1, Math.max(2, N)], [pad.l, width - pad.r]);
  const z = s > 1.0001 ? zetaReal(s) : Infinity;
  const Ni = Math.min(NMAX, Math.round(N));
  const yHi = Math.max(sums[Ni], prods[Ni], Number.isFinite(z) ? z : 0) * 1.1;
  const yLo = 0.9; // both sequences start at 1
  const ys = linear([yLo, yHi], [height - pad.b, pad.t]);

  const draw = (ctx: CanvasRenderingContext2D, w: number) => {
    const lt = logTicks(1, N);
    drawAxes(ctx, th, {
      x: xs,
      y: ys,
      xTicks: lt.length >= 2 ? lt : [1, Math.round(N)],
      yTicks: ticks(1, yHi, 4),
      xLabel: 'N (log scale)',
    });
    if (Number.isFinite(z) && z < yHi) {
      ctx.strokeStyle = th.teal;
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, ys(z));
      ctx.lineTo(w - pad.r, ys(z));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.teal;
      ctx.font = `13px ${th.fontSans}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`ζ(${s.toFixed(2)})`, w - pad.r - 4, ys(z) - 4);
    }
    const stairs = (arr: Float64Array, color: string, widthPx: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      ctx.moveTo(xs(1), ys(arr[1]));
      for (let m = 2; m <= Ni; m++) {
        ctx.lineTo(xs(m), ys(arr[m - 1]));
        ctx.lineTo(xs(m), ys(arr[m]));
      }
      ctx.lineTo(xs(N), ys(arr[Ni]));
      ctx.stroke();
    };
    stairs(sums, th.blue, 1.8);
    stairs(prods, alpha(th.gold, 0.95), 1.8);

    ctx.font = `13px ${th.fontSans}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const items: [string, string][] = [
      [th.blue, 'Σ 1/nˢ over n ≤ N'],
      [th.gold, 'Π 1/(1 − p⁻ˢ) over primes p ≤ N'],
    ];
    items.forEach(([c, t], i) => {
      const y = pad.t + 10 + i * 20;
      ctx.fillStyle = c;
      ctx.fillRect(pad.l + 14, y - 1.5, 16, 3);
      ctx.fillStyle = th.inkMuted;
      ctx.fillText(t, pad.l + 38, y);
    });
  };

  return (
    <Canvas2D
      width={width}
      height={height}
      draw={draw}
      label={`Partial sums over integers and partial products over primes for s = ${s.toFixed(2)}, up to N = ${Math.round(N)}.`}
    />
  );
}
