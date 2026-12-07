// The quantity RH is really about: E(x) = (ψ(x) − x)/√x, from real data up
// to 10^9, inside the envelope RH guarantees. Optionally move one zero off
// the line (hypothetical) and see whether its wave escapes.

import { type ReactNode, useEffect, useMemo } from 'react';
import { schoenfeldBound } from '~/lib/math/explicit';
import { Canvas2D } from '../core/Canvas2D';
import { slider } from '../core/params';
import { logScale, linear, logTicks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';
import { type Band, ERR, GAMMA, SCHOENFELD_FROM, bandWithZero, binLeft } from './errorModel';

export const errorParams = {
  beta: slider('Move a zero to β (hypothetical)', 0.5, 0.95, 0.5, {
    step: 0.01,
    format: (v) => (v <= 0.5005 ? '½ (real)' : v.toFixed(2)),
  }),
  zero: slider('Which zero', 1, GAMMA.length, 1, {
    log: true,
    step: 1,
    ease: false,
    format: (v) => `#${Math.round(v)} (γ ≈ ${GAMMA[Math.round(v) - 1].toFixed(1)})`,
  }),
};
type P = typeof errorParams;

// asinh vertical scale: linear near 0 (where the real data lives), roughly
// logarithmic further out (where the envelope and escapes live).
const K = 0.6;
const Y = (v: number) => Math.asinh(v / K);
const Y_MAX = Y(45);
const Y_TICKS = [-30, -10, -3, -1, 0, 1, 3, 10, 30];

export function ErrorView({
  ctx,
  onBand,
}: {
  ctx: SceneCtx<P>;
  onBand?: (band: Band, beta: number, idx: number) => void;
}) {
  const { width: W, height: H } = ctx;
  const th = theme();
  const beta = ctx.params.beta;
  const idx = Math.round(ctx.params.zero) - 1;
  const band = useMemo(() => bandWithZero(beta, idx), [beta, idx]);
  const moved = beta > 0.5005;

  // Report the band for challenge logic (target values, not mid-ease).
  const tBeta = ctx.target.beta;
  const tIdx = Math.round(ctx.target.zero) - 1;
  const settledBand = useMemo(() => bandWithZero(tBeta, tIdx), [tBeta, tIdx]);
  useEffect(() => onBand?.(settledBand, tBeta, tIdx), [settledBand, tBeta, tIdx, onBand]);

  const pad = { l: 46, r: 14, t: 16, b: 30 };
  const xs = logScale([ERR.x0, ERR.x1], [pad.l, W - pad.r]);
  const yy = linear([-Y_MAX, Y_MAX], [H - pad.b, pad.t]);
  const py = (v: number) => yy(Y(v));

  const draw = (g: CanvasRenderingContext2D) => {
    // grid
    g.font = `12px ${th.fontSans}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (const v of Y_TICKS) {
      g.strokeStyle = v === 0 ? alpha(th.ink, 0.35) : alpha(th.rule, 0.6);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(pad.l, Math.round(py(v)) + 0.5);
      g.lineTo(W - pad.r, Math.round(py(v)) + 0.5);
      g.stroke();
      g.fillStyle = th.inkFaint;
      g.fillText(v > 0 ? `+${v}` : String(v), pad.l - 8, py(v));
    }
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (const t of logTicks(ERR.x0, ERR.x1)) {
      const e = Math.round(Math.log10(t));
      g.fillStyle = th.inkFaint;
      g.fillText(`10`, xs(t) - 4, H - pad.b + 8);
      g.font = `9px ${th.fontSans}`;
      g.fillText(String(e), xs(t) + 6, H - pad.b + 4);
      g.font = `12px ${th.fontSans}`;
    }

    // RH envelope (Schoenfeld)
    g.save();
    g.setLineDash([6, 5]);
    g.strokeStyle = th.teal;
    g.lineWidth = 1.4;
    for (const sgn of [1, -1]) {
      g.beginPath();
      for (let i = 0; i <= 200; i++) {
        const x = SCHOENFELD_FROM * Math.pow(ERR.x1 / SCHOENFELD_FROM, i / 200);
        const X = xs(x);
        const Yv = py(sgn * schoenfeldBound(x));
        if (i === 0) g.moveTo(X, Yv);
        else g.lineTo(X, Yv);
      }
      g.stroke();
    }
    g.restore();
    g.fillStyle = th.teal;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText('If RH is true, E(x) stays inside this envelope', xs(2e3), py(schoenfeldBound(2e3)) - 8);

    // Real data band
    const fillBand = (mn: ArrayLike<number>, mx: ArrayLike<number>, color: string, a: number) => {
      g.beginPath();
      for (let b = 0; b < ERR.bins; b++) g.lineTo(xs(binLeft(b + 0.5)), py(mx[b]));
      for (let b = ERR.bins - 1; b >= 0; b--) g.lineTo(xs(binLeft(b + 0.5)), py(mn[b]));
      g.closePath();
      g.fillStyle = alpha(color, a);
      g.fill();
      g.strokeStyle = alpha(color, Math.min(1, a + 0.4));
      g.lineWidth = 1;
      g.stroke();
    };
    fillBand(ERR.min, ERR.max, th.gold, moved ? 0.35 : 0.7);
    if (moved) {
      fillBand(band.min, band.max, th.rose, 0.55);
      if (band.escapeBin >= 0) {
        const X = xs(binLeft(band.escapeBin));
        g.strokeStyle = th.rose;
        g.setLineDash([3, 3]);
        g.beginPath();
        g.moveTo(X, pad.t);
        g.lineTo(X, H - pad.b);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = th.rose;
        g.textAlign = X > W * 0.6 ? 'right' : 'left';
        g.textBaseline = 'top';
        g.fillText(
          `escapes near x ≈ ${fmtX(binLeft(band.escapeBin))}`,
          X + (X > W * 0.6 ? -6 : 6),
          pad.t + 4,
        );
      }
    }

    // legend
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const items: [string, string][] = [[th.gold, 'E(x) = (ψ(x) − x)/√x, real data']];
    if (moved) items.push([th.rose, `HYPOTHETICAL: zero #${idx + 1} moved to β = ${beta.toFixed(2)}`]);
    items.forEach(([c, t], i) => {
      const y = H - pad.b - 16 - i * 18;
      g.fillStyle = c;
      g.fillRect(pad.l + 12, y - 4, 14, 8);
      g.fillStyle = th.inkMuted;
      g.fillText(t, pad.l + 32, y);
    });
  };

  return (
    <Canvas2D
      width={W}
      height={H}
      draw={draw}
      label={`Normalized prime counting error from x = 10 to 10 to the 9, staying between about minus 1 and plus 1, inside the envelope implied by the Riemann Hypothesis.${moved ? ` Hypothetical zero moved to real part ${beta.toFixed(2)}${band.escapeBin >= 0 ? ', which escapes the envelope.' : ', which stays inside in this range.'}` : ''}`}
    />
  );
}

export function fmtX(x: number) {
  if (x < 1e5) return Math.round(x).toLocaleString('en-US');
  const sup = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
  const e = Math.floor(Math.log10(x));
  const m = Math.round(x / 10 ** e);
  return m === 1 ? `10${sup(e)}` : m === 10 ? `10${sup(e + 1)}` : `${m}·10${sup(e)}`;
}

export function ErrorScene({ extraCaption }: { extraCaption?: ReactNode }) {
  return (
    <Scene
      title="The error, at scale"
      params={errorParams}
      aspect={16 / 9}
      mobileAspect={4 / 4.2}
      caption={
        <>
          Gold is the real error E(x) = (ψ(x) − x)/√x for every x from 10 to a billion; it never
          leaves ±1, far inside the envelope RH would guarantee.{extraCaption}
        </>
      }
      footnote={
        <>
          Exact data from a segmented sieve run at build time (scripts/psi-error.mjs); each pixel
          shows the true min–max of E(x) in its range. Vertical axis is compressed (asinh). Envelope:
          |ψ(x) − x| &lt; √x·log²x/(8π) for x ≥ 73.2, Schoenfeld (1976), assuming RH. Rose is
          hypothetical and drawn conservatively.
        </>
      }
    >
      {(ctx) => <ErrorView ctx={ctx} />}
    </Scene>
  );
}
