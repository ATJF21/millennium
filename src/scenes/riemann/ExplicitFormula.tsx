// The explicit formula: adding nontrivial zeros of ζ one at a time rebuilds
// the prime staircase ψ(x) out of waves. Everything here is real data: the
// zeros are the first 1000 computed by scripts/zeta-zeros.mjs, and the
// staircase is the true ψ(x).

import { useEffect, useMemo, useRef } from 'react';
import zerosData from '~/data/zeta-zeros.json';
import { psiMain, sampleGrid, zeroWave } from '~/lib/math/explicit';
import { psiSteps } from '~/lib/math/primes';
import { Canvas2D } from '../core/Canvas2D';
import { useFrame } from '../core/hooks';
import { type SliderSpec, slider } from '../core/params';
import { drawAxes, linear, polyline, ticks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const GAMMA: number[] = zerosData.gamma;
const MAX_ZEROS = GAMMA.length;

// "Zero pairs" slider value v means v − 1 zeros (log slider needs min > 0).
const fullParams = {
  zeros: slider('Zeros used', 1, MAX_ZEROS + 1, 1, {
    log: true,
    step: 1,
    format: (v) => String(Math.round(v) - 1),
  }),
  xmax: slider('x up to', 10, 100, 40, { step: 1, format: (v) => String(Math.round(v)) }),
};

/** Incrementally maintained Σ_{k<n} wave_k on a fixed grid. */
class WaveSum {
  grid: Float64Array;
  sum: Float64Array;
  n = 0;
  constructor(grid: Float64Array) {
    this.grid = grid;
    this.sum = new Float64Array(grid.length);
  }
  to(n: number) {
    const { grid, sum } = this;
    while (this.n < n) {
      const g = GAMMA[this.n++];
      for (let i = 0; i < grid.length; i++) sum[i] += zeroWave(grid[i], g);
    }
    while (this.n > n) {
      const g = GAMMA[--this.n];
      for (let i = 0; i < grid.length; i++) sum[i] -= zeroWave(grid[i], g);
    }
  }
}

interface ViewProps {
  zerosEased: number; // fractional number of zeros
  xmax: number;
  width: number;
  height: number;
  hero?: boolean;
}

function ExplicitView({ zerosEased, xmax, width, height, hero }: ViewProps) {
  const th = theme();
  const pad = hero
    ? { l: 16, r: 16, t: 20, b: 26 }
    : { l: 44, r: 16, t: 18, b: 30 };
  const waveH = hero ? 0 : Math.max(60, height * 0.22);
  const plotBottom = height - pad.b - (waveH ? waveH + 14 : 0);
  const x0 = 1.05;

  const xs = linear([0, xmax], [pad.l, width - pad.r]);
  const ymax = xmax * 1.12;
  const ys = linear([-ymax * 0.04, ymax], [plotBottom, pad.t]);

  const steps = useMemo(() => psiSteps(100), []);

  // Grid depends on xmax and width only; resolution is set for the max zeros
  // the slider can reach in this variant so the cache survives slider moves.
  const gammaMax = hero ? GAMMA[150] : GAMMA[MAX_ZEROS - 1];
  const cache = useRef<WaveSum | null>(null);
  const key = `${xmax}|${Math.round(width)}|${hero}`;
  const keyRef = useRef('');
  if (keyRef.current !== key) {
    keyRef.current = key;
    const ppu = (width - pad.l - pad.r) / xmax;
    cache.current = new WaveSum(sampleGrid(x0, xmax, gammaMax, ppu));
  }
  const ws = cache.current!;
  const k = Math.max(0, Math.min(MAX_ZEROS, zerosEased));
  const kInt = Math.floor(k);
  const frac = k - kInt;
  ws.to(kInt);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (!hero) {
      drawAxes(ctx, th, {
        x: xs,
        y: ys,
        xTicks: ticks(0, xmax, 8),
        yTicks: ticks(0, ymax, 4),
        xLabel: 'x',
      });
    }

    // Main term x (faint guide)
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = alpha(th.brown, 0.65);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xs(0), ys(0));
    ctx.lineTo(xs(xmax), ys(xmax));
    ctx.stroke();
    ctx.restore();

    // True ψ(x) staircase
    ctx.strokeStyle = alpha(th.gold, hero ? 0.55 : 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xs(0), ys(0));
    let prev = 0;
    for (let i = 0; i < steps.x.length && steps.x[i] <= xmax; i++) {
      ctx.lineTo(xs(steps.x[i]), ys(prev));
      ctx.lineTo(xs(steps.x[i]), ys(steps.psi[i]));
      prev = steps.psi[i];
    }
    ctx.lineTo(xs(xmax), ys(prev));
    ctx.stroke();

    // Approximation from the explicit formula
    const g = ws.grid;
    const nextG = kInt < MAX_ZEROS ? GAMMA[kInt] : 0;
    const px = new Float64Array(g.length);
    const py = new Float64Array(g.length);
    for (let i = 0; i < g.length; i++) {
      let v = psiMain(g[i]) - ws.sum[i];
      if (frac > 0 && nextG) v -= frac * zeroWave(g[i], nextG);
      px[i] = xs(g[i]);
      py[i] = ys(Math.max(-ymax * 0.04, Math.min(ymax, v)));
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t - 4, w - pad.l - pad.r, plotBottom - pad.t + 4);
    ctx.clip();
    ctx.strokeStyle = th.blue;
    ctx.lineWidth = hero ? 2.2 : 1.8;
    ctx.lineJoin = 'round';
    ctx.shadowColor = alpha(th.blue, 0.5);
    ctx.shadowBlur = hero ? 10 : 6;
    polyline(ctx, px, py);
    ctx.stroke();
    ctx.restore();

    // Legend
    ctx.font = `13px ${th.fontSans}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const lx = hero ? pad.l + 8 : pad.l + 14;
    const items: [string, string][] = [
      [th.gold, 'ψ(x): the true prime staircase'],
      [th.blue, `x − (waves from ${kInt + (frac > 0.5 ? 1 : 0)} zeros) − small terms`],
    ];
    items.forEach(([c, label], i) => {
      const y = pad.t + 10 + i * 20;
      ctx.fillStyle = c;
      ctx.fillRect(lx, y - 1.5, 16, 3);
      ctx.fillStyle = th.inkMuted;
      ctx.fillText(label, lx + 24, y);
    });

    // The newest wave, on its own strip
    if (waveH && (kInt > 0 || frac > 0)) {
      const top = plotBottom + 30;
      const idx = frac > 0 ? kInt : kInt - 1;
      const gam = GAMMA[idx];
      const amp = 2 * Math.sqrt(xmax) / Math.hypot(0.5, gam);
      const wy = linear([-amp, amp], [top + waveH - 4, top + 18]);
      ctx.strokeStyle = alpha(th.rule, 0.8);
      ctx.beginPath();
      ctx.moveTo(pad.l, wy(0));
      ctx.lineTo(w - pad.r, wy(0));
      ctx.stroke();
      ctx.strokeStyle = th.teal;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = frac > 0 ? 0.4 + 0.6 * frac : 1;
      ctx.beginPath();
      for (let i = 0; i < g.length; i++) {
        const X = xs(g[i]);
        const Y = wy(-zeroWave(g[i], gam));
        if (i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.inkFaint;
      ctx.font = `12px ${th.fontSans}`;
      ctx.textBaseline = 'top';
      ctx.fillText(`newest wave: zero #${idx + 1}, γ ≈ ${gam.toFixed(3)}`, pad.l + 4, top);
    }
  };

  return (
    <Canvas2D
      width={width}
      height={height}
      draw={draw}
      label={`The prime staircase psi of x for x up to ${xmax}, in gold, and its reconstruction from ${kInt} zeros of the zeta function, in blue.`}
    />
  );
}

/**
 * Drives "add zeros one by one" by nudging a param's target each frame;
 * the Scene's spring easing turns that into smooth motion. Under reduced
 * motion the target moves in whole steps instead.
 */
function usePlayZeros<P extends { zeros: SliderSpec }>(ctx: SceneCtx<P>, offset: number, max: number) {
  const acc = useRef(0);
  useFrame(
    (dt) => {
      const n = (ctx.target.zeros as number) - offset;
      if (n >= max) {
        ctx.setPlaying(false);
        return;
      }
      // Slow for the first zeros (so each one is visible), then accelerate.
      const rate = n < 12 ? 1.6 : n < 40 ? 5 : n * 0.25;
      acc.current += rate * dt;
      const inc = ctx.reduced ? Math.floor(acc.current) : acc.current;
      if (inc <= 0) return;
      acc.current -= inc;
      ctx.set('zeros', Math.min(max, n + inc) + offset as never);
    },
    ctx.playing && ctx.active,
  );
}

const HERO_ZEROS = 150;
const heroParams = {
  zeros: slider('Zeros', 0, HERO_ZEROS, 0, { hidden: true }),
};

export function ExplicitFormulaHero() {
  return (
    <Scene
      variant="hero"
      params={heroParams}
      aspect={16 / 8}
      mobileAspect={4 / 3.4}
      playable
      autoplay
      caption={
        <>
          The gold staircase climbs by log p at every prime power p<sup>k</sup>. The blue curve
          starts as a straight line and then adds one wave for each zero of the Riemann zeta
          function. With enough waves it locks onto every step.
        </>
      }
      actions={(ctx) => [
        {
          label: `Show all ${HERO_ZEROS}`,
          onClick: () => {
            ctx.setPlaying(false);
            ctx.set('zeros', HERO_ZEROS);
          },
          disabled: ctx.target.zeros >= HERO_ZEROS,
        },
      ]}
      readout={(ctx) => (
        <span>
          zeros added: <b>{Math.round(ctx.params.zeros)}</b>
        </span>
      )}
    >
      {(ctx) => <HeroInner ctx={ctx} />}
    </Scene>
  );
}

function HeroInner({ ctx }: { ctx: SceneCtx<typeof heroParams> }) {
  usePlayZeros(ctx, 0, HERO_ZEROS);
  // Reduced motion: no autoplay, so start from the finished picture.
  const { reduced, resetCount, set } = ctx;
  useEffect(() => {
    if (reduced && resetCount === 0) set('zeros', HERO_ZEROS);
  }, [reduced, resetCount, set]);
  return (
    <ExplicitView
      zerosEased={ctx.params.zeros}
      xmax={30}
      width={ctx.width}
      height={ctx.height}
      hero
    />
  );
}

export function ExplicitFormulaScene() {
  return (
    <Scene
      title="Primes from zeros"
      params={fullParams}
      aspect={16 / 9.5}
      mobileAspect={4 / 4.4}
      playable
      caption={
        <>
          Press play to add zeros one at a time, or drag the slider. Each zero{' '}
          <i>ρ = ½ + iγ</i> contributes a wave of frequency γ in log x, shown in the bottom strip.
          Bigger γ means faster wiggles and a smaller amplitude. Their sum, subtracted from x,
          converges to the staircase.
        </>
      }
      footnote={
        <>
          Exact explicit formula with the first {MAX_ZEROS} zeros, computed in this project to
          10 decimal places. The leftover wiggles near each jump come from cutting the infinite
          sum off. They shrink, but never disappear, for any finite number of zeros.
        </>
      }
      readout={(ctx) => (
        <>
          <span>
            zeros: <b>{Math.round(ctx.params.zeros) - 1}</b>
          </span>
          <span>
            highest γ:{' '}
            <b>{Math.round(ctx.params.zeros) > 1 ? GAMMA[Math.round(ctx.params.zeros) - 2].toFixed(3) : '—'}</b>
          </span>
        </>
      )}
    >
      {(ctx) => <FullInner ctx={ctx} />}
    </Scene>
  );
}

function FullInner({ ctx }: { ctx: SceneCtx<typeof fullParams> }) {
  usePlayZeros(ctx, 1, MAX_ZEROS);
  return (
    <ExplicitView
      zerosEased={ctx.params.zeros - 1}
      xmax={ctx.params.xmax}
      width={ctx.width}
      height={ctx.height}
    />
  );
}
