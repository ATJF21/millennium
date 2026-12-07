// The explicit formula: adding nontrivial zeros of ζ one at a time rebuilds
// the prime staircase ψ(x) out of waves. Everything here is real data: the
// zeros are the first 1000 computed by scripts/zeta-zeros.mjs, and the
// staircase is the true ψ(x).

import { useEffect, useMemo, useRef } from 'react';
import { offLineShift } from '~/lib/math/explicit';
import zerosData from '~/data/zeta-zeros.json';
import { psiMain, sampleGrid, zeroWave } from '~/lib/math/explicit';
import { psiSteps } from '~/lib/math/primes';
import { Canvas2D } from '../core/Canvas2D';
import { useFrame } from '../core/hooks';
import { type SliderSpec, slider } from '../core/params';
import { clamp, drawAxes, linear, polyline, smoothstep, ticks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const GAMMA: number[] = zerosData.gamma;
const HERO_ZEROS = 150;
const MAX_ZEROS = GAMMA.length;

// "Zero pairs" slider value v means v − 1 zeros (log slider needs min > 0).
const fullParams = {
  zeros: slider('Zeros used', 1, MAX_ZEROS + 1, 1, {
    log: true,
    step: 1,
    format: (v) => String(Math.round(v) - 1),
  }),
  xmax: slider('x up to', 10, 100, 40, { step: 1, format: (v) => String(Math.round(v)) }),
  beta: slider('Zero #1 real part β (hypothetical)', 0.5, 0.95, 0.5, {
    step: 0.01,
    format: (v) => v.toFixed(2),
  }),
};

/** Inset map of the critical strip where zero #1 can be dragged off the line. */
const INSET = { w: 118, h: 150, gammaMax: 50 };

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
  /** Real part of zero #1. ½ is the truth; anything else is HYPOTHETICAL. */
  beta?: number;
  onBeta?: (b: number) => void;
}

function ExplicitView({ zerosEased, xmax, width, height, hero, beta = 0.5, onBeta }: ViewProps) {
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
    ctx.strokeStyle = alpha(th.gold, hero ? 0.75 : 0.8);
    ctx.lineWidth = hero ? 3 : 1.5;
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
    const hy = new Float64Array(g.length); // hypothetical curve (zero #1 moved)
    const moved = beta > 0.5005 && k > 0;
    const w1 = Math.min(1, k); // zero #1 fades in with the first zero
    const yClamp = (v: number) => ys(Math.max(-ymax * 0.04, Math.min(ymax, v)));
    for (let i = 0; i < g.length; i++) {
      let v = psiMain(g[i]) - ws.sum[i];
      if (frac > 0 && nextG) v -= frac * zeroWave(g[i], nextG);
      px[i] = xs(g[i]);
      py[i] = yClamp(v);
      if (moved) hy[i] = yClamp(v + w1 * offLineShift(g[i], beta, GAMMA[0]));
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t - 4, w - pad.l - pad.r, plotBottom - pad.t + 4);
    ctx.clip();
    ctx.strokeStyle = moved ? alpha(th.blue, 0.35) : th.blue;
    ctx.lineWidth = hero ? 2.2 : 1.8;
    ctx.lineJoin = 'round';
    ctx.shadowColor = alpha(th.blue, 0.5);
    ctx.shadowBlur = moved ? 0 : hero ? 10 : 6;
    polyline(ctx, px, py);
    ctx.stroke();
    if (moved) {
      ctx.strokeStyle = th.rose;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = alpha(th.rose, 0.5);
      ctx.shadowBlur = 6;
      polyline(ctx, px, hy);
      ctx.stroke();
    }
    ctx.restore();

    if (hero) drawLockOn(ctx, w, h);
    if (!hero && onBeta) drawInset(ctx, w);

    // Legend
    ctx.font = `13px ${th.fontSans}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const lx = hero ? pad.l + 8 : pad.l + 14;
    const items: [string, string][] = [
      [th.gold, 'ψ(x): the true prime staircase'],
      [th.blue, `x − (waves from ${kInt + (frac > 0.5 ? 1 : 0)} zeros) − small terms`],
    ];
    if (moved) items.push([th.rose, `HYPOTHETICAL: zero #1 moved to β = ${beta.toFixed(2)}`]);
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


  // ---- Hero ending: magnify x ∈ [6.4, 9.6] (jumps at 7, 8, 9) so the
  // lock-on is visible even when the curves overlap at full scale.
  const ZX: [number, number] = [6.4, 9.6];
  const ZY: [number, number] = [3.6, 8.3];
  function drawLockOn(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const a = smoothstep(80, HERO_ZEROS, k);
    if (a <= 0.01) return;
    const bw = Math.min(300, w * 0.36);
    const bh = bw * 0.72;
    const bx = w - pad.r - bw - 6;
    const by = h - pad.b - bh - 6;
    ctx.save();
    ctx.globalAlpha = a;
    // source rectangle on the main plot + connectors
    const sx0 = xs(ZX[0]), sx1 = xs(ZX[1]), sy0 = ys(ZY[1]), sy1 = ys(ZY[0]);
    ctx.strokeStyle = alpha(th.ink, 0.5);
    ctx.lineWidth = 1;
    ctx.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
    ctx.beginPath();
    ctx.moveTo(sx1, sy0);
    ctx.lineTo(bx, by);
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(bx, by + bh);
    ctx.strokeStyle = alpha(th.ink, 0.18);
    ctx.stroke();
    ctx.fillStyle = alpha(th.bgSunken, 0.92);
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = alpha(th.ink, 0.5);
    ctx.strokeRect(bx, by, bw, bh);
    const zx = linear(ZX, [bx + 8, bx + bw - 8]);
    const zy = linear(ZY, [by + bh - 8, by + 22]);
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();
    // true staircase
    ctx.strokeStyle = th.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let prev = 0;
    let started = false;
    for (let i = 0; i < steps.x.length && steps.x[i] <= ZX[1] + 1; i++) {
      if (steps.x[i] < ZX[0]) {
        prev = steps.psi[i];
        continue;
      }
      if (!started) {
        ctx.moveTo(zx(ZX[0]), zy(prev));
        started = true;
      }
      ctx.lineTo(zx(Math.min(ZX[1], steps.x[i])), zy(prev));
      if (steps.x[i] <= ZX[1]) ctx.lineTo(zx(steps.x[i]), zy(steps.psi[i]));
      prev = steps.psi[i];
    }
    ctx.lineTo(zx(ZX[1]), zy(prev));
    ctx.stroke();
    // approximation, sampled densely here
    ctx.strokeStyle = th.blue;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const n = 260;
    for (let j = 0; j <= n; j++) {
      const x = ZX[0] + ((ZX[1] - ZX[0]) * j) / n;
      let v = psiMain(x);
      for (let q = 0; q < kInt; q++) v -= zeroWave(x, GAMMA[q]);
      if (frac > 0 && kInt < MAX_ZEROS) v -= frac * zeroWave(x, GAMMA[kInt]);
      if (j === 0) ctx.moveTo(zx(x), zy(v));
      else ctx.lineTo(zx(x), zy(v));
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = th.inkMuted;
    ctx.font = `12px ${th.fontSans}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('zoom: jumps at 7, 8 and 9', bx + 8, by + 6);
    ctx.restore();
  }

  // ---- Inset: the critical strip, with zero #1 draggable (hypothetically)
  function insetBox(w: number) {
    return { x: w - pad.r - INSET.w - 8, y: pad.t + 6, w: INSET.w, h: INSET.h };
  }
  function drawInset(ctx: CanvasRenderingContext2D, w: number) {
    const b = insetBox(w);
    const sx = linear([0, 1], [b.x + 10, b.x + b.w - 10]);
    const sy = linear([0, INSET.gammaMax], [b.y + b.h - 18, b.y + 22]);
    ctx.save();
    ctx.fillStyle = alpha(th.bgSunken, 0.9);
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = th.rule;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = alpha(th.ink, 0.3);
    ctx.beginPath();
    ctx.moveTo(sx(0), sy(0));
    ctx.lineTo(sx(0), sy(INSET.gammaMax));
    ctx.moveTo(sx(1), sy(0));
    ctx.lineTo(sx(1), sy(INSET.gammaMax));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = alpha(th.teal, 0.8);
    ctx.beginPath();
    ctx.moveTo(sx(0.5), sy(0));
    ctx.lineTo(sx(0.5), sy(INSET.gammaMax));
    ctx.stroke();
    for (let q = 1; q < GAMMA.length && GAMMA[q] < INSET.gammaMax; q++) {
      ctx.fillStyle = q < k ? th.teal : alpha(th.teal, 0.35);
      ctx.beginPath();
      ctx.arc(sx(0.5), sy(GAMMA[q]), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const zx = sx(beta), zy = sy(GAMMA[0]);
    if (beta > 0.5005) {
      ctx.strokeStyle = alpha(th.teal, 0.5);
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(sx(0.5), zy, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = beta > 0.5005 ? th.rose : th.teal;
    ctx.beginPath();
    ctx.arc(zx, zy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = th.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(zx, zy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = th.inkMuted;
    ctx.font = `11px ${th.fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('drag zero #1', b.x + b.w / 2, b.y + 5);
    ctx.textBaseline = 'bottom';
    ctx.fillText('0      ½      1', b.x + b.w / 2, b.y + b.h - 2);
    ctx.restore();
  }
  const dragging = useRef(false);
  const pickBeta = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const b = insetBox(width);
    const sx = linear([0, 1], [b.x + 10, b.x + b.w - 10]);
    return clamp(sx.invert(e.clientX - r.left), 0.5, 0.95);
  };
  const nearZero = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const b = insetBox(width);
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  };
  const pointer = onBeta
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
          if (!nearZero(e)) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          onBeta(pickBeta(e));
        },
        onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
          if (dragging.current) onBeta(pickBeta(e));
          e.currentTarget.style.cursor = dragging.current || nearZero(e) ? 'ew-resize' : 'default';
        },
        onPointerUp: () => (dragging.current = false),
        onPointerCancel: () => (dragging.current = false),
      }
    : {};

  return (
    <Canvas2D
      width={width}
      height={height}
      draw={draw}
      label={`The prime staircase psi of x for x up to ${xmax}, in gold, and its reconstruction from ${kInt} zeros of the zeta function, in blue.${beta > 0.5005 ? ` Hypothetically, zero number 1 is moved to real part ${beta.toFixed(2)}, shown in rose.` : ''}`}
      style={{ touchAction: onBeta ? 'pan-y' : undefined }}
      {...pointer}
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

const heroParams = {
  zeros: slider('Zeros', 0, HERO_ZEROS, 0, { hidden: true }),
};

export function ExplicitFormulaHero() {
  return (
    <Scene
      variant="hero"
      params={heroParams}
      aspect={16 / 7}
      mobileAspect={4 / 3.4}
      playable
      autoplay
      caption={
        <>
          Gold: a staircase that steps up at every prime and prime power. Blue: a straight line
          plus one wave per zero of the zeta function, locking onto gold as zeros are added.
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
          Add zeros with Play or the slider; the strip below shows the newest wave. Then drag zero
          #1 off the critical line in the inset (or use the β slider) to see what a
          <b> hypothetical</b> off-line zero would do.
        </>
      }
      footnote={
        <>
          Exact explicit formula with the first {MAX_ZEROS} computed zeros. The rose curve is
          hypothetical: every zero ever computed has β = ½. A real off-line zero would also force a
          mirror zero at 1 − β, whose smaller wave we leave out.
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
      beta={ctx.params.beta}
      onBeta={(b) => ctx.set('beta', Math.round(b * 100) / 100)}
    />
  );
}
