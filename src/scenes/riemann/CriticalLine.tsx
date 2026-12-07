// Walking up a vertical line Re(s) = σ: the path traced by ζ(σ + it) in the
// complex plane, next to |ζ(σ + it)|. On σ = ½ the path keeps passing
// exactly through 0 (the zeros); move σ off the line and it misses.

import { useMemo } from 'react';
import zerosData from '~/data/zeta-zeros.json';
import { zeta } from '~/lib/math/zeta';
import { Canvas2D } from '../core/Canvas2D';
import { useFrame } from '../core/hooks';
import { slider } from '../core/params';
import { drawAxes, linear, ticks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const TMAX = 60;
const DT = 0.01;
const GAMMA: number[] = zerosData.gamma;

const params = {
  t: slider('t (height)', 0, TMAX, 0, { step: 0.01, format: (v) => v.toFixed(2) }),
  sigma: slider('σ = Re(s)', 0.2, 0.9, 0.5, { step: 0.01, format: (v) => v.toFixed(2) }),
};

export function CriticalLine() {
  return (
    <Scene
      title="Walking up the critical line"
      params={params}
      aspect={16 / 8}
      mobileAspect={4 / 6}
      playable
      caption={
        <>
          Press play to walk upward along the line Re(s) = σ. The left panel traces the value
          ζ(σ + it), and the right panel shows its size |ζ|. With σ = ½ the path keeps swinging
          back through the origin, once for every zero. Nudge σ away from ½ and the path still
          loops, but now it misses the origin. RH says that this miss happens at every σ ≠ ½ inside the
          strip, all the way up.
        </>
      }
      footnote={<>Exact values of ζ, sampled every 0.01 in t. Teal dots mark the known zeros.</>}
      readout={(ctx) => {
        const s = ctx.target.sigma;
        const z = zeta({ re: s, im: ctx.target.t });
        const passed = GAMMA.filter((g) => g <= ctx.target.t).length;
        return (
          <>
            <span>
              ζ({s.toFixed(2)} + {ctx.target.t.toFixed(2)}i) = {z.re.toFixed(3)}{' '}
              {z.im < 0 ? '−' : '+'} {Math.abs(z.im).toFixed(3)}i
            </span>
            <span>zeros passed (on σ = ½): {passed}</span>
          </>
        );
      }}
    >
      {(ctx) => <Inner ctx={ctx} />}
    </Scene>
  );
}

function Inner({ ctx }: { ctx: SceneCtx<typeof params> }) {
  const { width: W, height: H } = ctx;
  const th = theme();
  const sigma = ctx.params.sigma;
  const T = ctx.params.t;

  useFrame(
    (dt) => {
      const next = ctx.target.t + dt * (ctx.reduced ? 3 : 2.2);
      if (next >= TMAX) {
        ctx.set('t', TMAX);
        ctx.setPlaying(false);
      } else ctx.set('t', Math.round(next / 0.01) * 0.01);
    },
    ctx.playing && ctx.active,
  );

  // Path samples for the current σ (recomputed while σ eases; ~6000 evals).
  const path = useMemo(() => {
    const n = Math.round(TMAX / DT) + 1;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const mag = new Float64Array(n);
    // Bounding box of the whole path (always including the origin), so the
    // plane is scaled to the real values instead of clipping them.
    let x0 = 0, x1 = 0, y0 = 0, y1 = 0, mmax = 0;
    for (let i = 0; i < n; i++) {
      const z = zeta({ re: sigma, im: i * DT });
      re[i] = z.re;
      im[i] = z.im;
      mag[i] = Math.hypot(z.re, z.im);
      if (z.re < x0) x0 = z.re;
      if (z.re > x1) x1 = z.re;
      if (z.im < y0) y0 = z.im;
      if (z.im > y1) y1 = z.im;
      if (mag[i] > mmax) mmax = mag[i];
    }
    return { re, im, mag, n, box: { x0, x1, y0, y1 }, mmax };
  }, [sigma]);

  const narrow = W < 640;
  // Layout: complex plane (left / top) and |ζ| graph (right / bottom).
  const planeBox = narrow
    ? { x: 0, y: 0, w: W, h: H * 0.55 }
    : { x: 0, y: 0, w: Math.min(W * 0.42, H * 1.05), h: H };
  const graphBox = narrow
    ? { x: 0, y: H * 0.55, w: W, h: H * 0.45 }
    : { x: planeBox.w, y: 0, w: W - planeBox.w, h: H };

  const draw = (g: CanvasRenderingContext2D) => {
    const iEnd = Math.min(path.n - 1, Math.floor(T / DT));

    // ---- Complex plane
    const { x0, x1, y0, y1 } = path.box;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const k = Math.min(
      (planeBox.w - 36) / Math.max(1e-9, x1 - x0),
      (planeBox.h - 36) / Math.max(1e-9, y1 - y0),
    );
    const cxp = planeBox.x + planeBox.w / 2;
    const cyp = planeBox.y + planeBox.h / 2;
    const P = (re: number, im: number): [number, number] => [
      cxp + (re - mx) * k,
      cyp - (im - my) * k,
    ];
    const [ox, oy] = P(0, 0);
    const [ax0, ay0] = P(x0, y1);
    const [ax1, ay1] = P(x1, y0);
    g.strokeStyle = alpha(th.rule, 0.9);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax0 - 10, oy);
    g.lineTo(ax1 + 10, oy);
    g.moveTo(ox, ay0 - 10);
    g.lineTo(ox, ay1 + 10);
    g.stroke();
    g.fillStyle = th.inkFaint;
    g.font = `12px ${th.fontSans}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('ζ(s) plane', planeBox.x + 10, planeBox.y + 8);
    // Origin target
    g.strokeStyle = th.teal;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ox, oy, 5, 0, Math.PI * 2);
    g.stroke();

    if (iEnd > 0) {
      // Older parts of the path fade.
      const segs = 6;
      for (let sgi = 0; sgi < segs; sgi++) {
        const a = Math.floor((iEnd * sgi) / segs);
        const b = Math.floor((iEnd * (sgi + 1)) / segs);
        g.strokeStyle = alpha(th.blue, 0.25 + (0.75 * (sgi + 1)) / segs);
        g.lineWidth = 1.6;
        g.beginPath();
        for (let i = a; i <= b; i++) {
          const [x, y] = P(path.re[i], path.im[i]);
          if (i === a) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      const [hx, hy] = P(path.re[iEnd], path.im[iEnd]);
      g.fillStyle = th.gold;
      g.shadowColor = alpha(th.gold, 0.7);
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(hx, hy, 4.5, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }

    // ---- |ζ| graph
    const pad = { l: 40, r: 14, t: 26, b: 28 };
    const xs = linear([0, TMAX], [graphBox.x + pad.l, graphBox.x + graphBox.w - pad.r]);
    const yTop = Math.max(4, Math.ceil(path.mmax));
    const ys = linear([0, yTop * 1.04], [graphBox.y + graphBox.h - pad.b, graphBox.y + pad.t]);
    drawAxes(g, th, {
      x: xs,
      y: ys,
      xTicks: ticks(0, TMAX, narrow ? 4 : 6),
      yTicks: ticks(0, yTop, 4),
      xLabel: 't',
    });
    g.fillStyle = th.inkFaint;
    g.font = `12px ${th.fontSans}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(`|ζ(${sigma.toFixed(2)} + it)|`, xs(0) + 6, graphBox.y + 6);

    // Full curve faint, walked part bright
    const curve = (a: number, b: number, color: string, lw: number) => {
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.beginPath();
      for (let i = a; i <= b; i += 2) {
        const x = xs(i * DT);
        const y = ys(path.mag[i]);
        if (i === a) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    };
    curve(0, path.n - 1, alpha(th.blue, 0.22), 1.2);
    if (iEnd > 0) curve(0, iEnd, th.blue, 1.8);

    // Known zeros on the critical line
    for (const gm of GAMMA) {
      if (gm > TMAX) break;
      g.fillStyle = gm <= T ? th.teal : alpha(th.teal, 0.35);
      g.beginPath();
      g.arc(xs(gm), ys(0), 3.2, 0, Math.PI * 2);
      g.fill();
    }
    // Cursor
    g.strokeStyle = alpha(th.gold, 0.8);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(xs(T), ys(0));
    g.lineTo(xs(T), ys(yTop));
    g.stroke();
  };

  return (
    <Canvas2D
      width={W}
      height={H}
      draw={draw}
      label={`Path of zeta of ${sigma.toFixed(2)} plus i t for t from 0 to ${T.toFixed(1)}, and a graph of its absolute value.`}
    />
  );
}

