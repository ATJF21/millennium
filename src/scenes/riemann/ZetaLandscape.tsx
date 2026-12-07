// Domain coloring of the actual ζ(s), computed pixel by pixel in a Web
// Worker. Drag to pan (mouse/pen), use the presets or zoom buttons, or the
// arrow and +/− keys when the picture has focus.

import { useEffect, useReducer, useRef, useState } from 'react';
import { zeta } from '~/lib/math/zeta';
import { Canvas2D } from '../core/Canvas2D';
import { stepSpring, useFrame } from '../core/hooks';
import { select } from '../core/params';
import { fmt, ticks } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';
import type { RenderRequest, RenderResult } from './zeta.worker';

interface View {
  cx: number; // Re s at center
  cy: number; // Im s at center
  h: number; // visible height in units of Im s
}

const PRESETS = {
  overview: { cx: -3, cy: 9, h: 26 },
  strip: { cx: 0.5, cy: 21, h: 26 },
  close: { cx: 0.5, cy: 14.3, h: 5 },
} satisfies Record<string, View>;
type Preset = keyof typeof PRESETS;

const params = {
  view: select<Preset>(
    'View',
    [
      { value: 'overview', label: 'Overview' },
      { value: 'strip', label: 'Critical strip' },
      { value: 'close', label: 'First zero' },
    ],
    'overview',
  ),
};

interface Controller {
  target: View;
  bump: () => void;
}

export function ZetaLandscape() {
  const ctl = useRef<Controller>({ target: { ...PRESETS.overview }, bump: () => {} });
  const zoom = (k: number) => {
    const t = ctl.current.target;
    ctl.current.target = { ...t, h: Math.min(120, Math.max(0.5, t.h * k)) };
    ctl.current.bump();
  };
  return (
    <Scene
      title="The landscape of ζ(s)"
      params={params}
      aspect={16 / 10}
      mobileAspect={4 / 4.6}
      caption={
        <>
          Every point s of the complex plane gets a color from the value ζ(s). The hue shows its
          direction (argument) and the bands show its size: each band is one doubling. A{' '}
          <b>zero</b> is a point where all the colors meet. A <b>pole</b> (at s = 1) is a point
          where they also meet, but circle the other way. The trivial zeros sit at −2, −4, −6, … on
          the real line. Every other zero found so far lies on the teal line Re(s) = ½.
        </>
      }
      footnote={
        <>
          Computed live: ζ(s) is evaluated at every pixel with Euler–Maclaurin summation, and with
          the functional equation when Re s &lt; 0. Hover or tap to read off values.
        </>
      }
      actions={() => [
        { label: 'Zoom in', onClick: () => zoom(0.6) },
        { label: 'Zoom out', onClick: () => zoom(1 / 0.6) },
      ]}
    >
      {(ctx) => <Landscape ctx={ctx} ctl={ctl.current} />}
    </Scene>
  );
}

function Landscape({ ctx, ctl }: { ctx: SceneCtx<typeof params>; ctl: Controller }) {
  const { width: W, height: H, reduced, active } = ctx;
  const th = theme();
  const [, force] = useReducer((n: number) => n + 1, 0);
  ctl.bump = force;

  const cur = useRef<View>({ ...ctl.target });
  const vel = useRef({ cx: 0, cy: 0, lh: 0 });
  const bitmap = useRef<{ canvas: HTMLCanvasElement; view: View; W: number; H: number } | null>(
    null,
  );
  const [hover, setHover] = useState<{ s: [number, number]; z: [number, number] } | null>(null);

  // Preset changes and Reset retarget the view.
  const preset = ctx.target.view;
  useEffect(() => {
    ctl.target = { ...PRESETS[preset] };
    force();
  }, [preset, ctx.resetCount, ctl]);

  const t = ctl.target;
  const c = cur.current;
  const settled =
    Math.abs(c.cx - t.cx) < 1e-6 * t.h &&
    Math.abs(c.cy - t.cy) < 1e-6 * t.h &&
    Math.abs(Math.log(c.h / t.h)) < 1e-6;

  if (reduced && !settled) {
    cur.current = { ...t };
  }

  useFrame(
    (dt) => {
      const tg = ctl.target;
      const v = vel.current;
      const cc = cur.current;
      let lh = Math.log(cc.h);
      [cc.cx, v.cx] = stepSpring(cc.cx, v.cx, tg.cx, dt, 9);
      [cc.cy, v.cy] = stepSpring(cc.cy, v.cy, tg.cy, dt, 9);
      [lh, v.lh] = stepSpring(lh, v.lh, Math.log(tg.h), dt, 9);
      cc.h = Math.exp(lh);
      if (
        Math.abs(cc.cx - tg.cx) < 1e-6 * tg.h &&
        Math.abs(cc.cy - tg.cy) < 1e-6 * tg.h &&
        Math.abs(lh - Math.log(tg.h)) < 1e-6
      ) {
        cur.current = { ...tg };
        vel.current = { cx: 0, cy: 0, lh: 0 };
      }
      force();
    },
    active && !reduced && !settled,
  );

  // ---- Worker rendering -------------------------------------------------
  const worker = useRef<Worker | null>(null);
  const reqId = useRef(0);
  useEffect(() => {
    if (!active || worker.current) return;
    worker.current = new Worker(new URL('./zeta.worker.ts', import.meta.url), { type: 'module' });
    return undefined;
  }, [active]);
  useEffect(() => () => worker.current?.terminate(), []);

  const viewKey = `${c.cx}|${c.cy}|${c.h}|${W}|${H}`;
  useEffect(() => {
    const wk = worker.current;
    if (!wk || !settled || W <= 0) return;
    const bm = bitmap.current;
    if (bm && bm.W === W && bm.H === H && sameView(bm.view, cur.current)) return;
    const view = { ...cur.current };
    const timer = setTimeout(() => {
      const passes = [4, 1];
      const run = (pass: number) => {
        const scale = passes[pass];
        const id = ++reqId.current;
        const bw = Math.max(8, Math.round(W / scale));
        const bh = Math.max(8, Math.round(H / scale));
        const req: RenderRequest = { id, cx: view.cx, cy: view.cy, upp: view.h / bh, w: bw, h: bh };
        wk.onmessage = (e: MessageEvent<RenderResult>) => {
          if (e.data.id !== reqId.current) return;
          const cv = document.createElement('canvas');
          cv.width = e.data.w;
          cv.height = e.data.h;
          cv.getContext('2d')!.putImageData(
            new ImageData(new Uint8ClampedArray(e.data.pixels), e.data.w, e.data.h),
            0,
            0,
          );
          bitmap.current = { canvas: cv, view, W, H };
          force();
          if (pass + 1 < passes.length) run(pass + 1);
        };
        wk.postMessage(req);
      };
      run(0);
    }, 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey, settled, active]);

  // ---- Drawing ------------------------------------------------------------
  const u = c.h / H; // units per CSS px
  const toPx = (sig: number, im: number): [number, number] => [
    W / 2 + (sig - c.cx) / u,
    H / 2 - (im - c.cy) / u,
  ];
  const toS = (px: number, py: number): [number, number] => [
    c.cx + (px - W / 2) * u,
    c.cy - (py - H / 2) * u,
  ];

  const draw = (g: CanvasRenderingContext2D) => {
    g.fillStyle = th.bgSunken;
    g.fillRect(0, 0, W, H);
    const bm = bitmap.current;
    if (bm) {
      const v = bm.view;
      const halfW = (v.h * (bm.W / bm.H)) / 2;
      const [x0, y0] = toPx(v.cx - halfW, v.cy + v.h / 2);
      const [x1, y1] = toPx(v.cx + halfW, v.cy - v.h / 2);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(bm.canvas, x0, y0, x1 - x0, y1 - y0);
    } else {
      g.fillStyle = th.inkFaint;
      g.font = `14px ${th.fontSans}`;
      g.textAlign = 'center';
      g.fillText('computing ζ(s)…', W / 2, H / 2);
    }

    // Critical strip boundaries and the critical line
    const line = (sig: number, color: string, wpx: number, dash: number[] = []) => {
      const [x] = toPx(sig, 0);
      if (x < -2 || x > W + 2) return;
      g.save();
      g.strokeStyle = color;
      g.lineWidth = wpx;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
      g.restore();
    };
    line(0, alpha('#ffffff', 0.35), 1, [5, 5]);
    line(1, alpha('#ffffff', 0.35), 1, [5, 5]);
    line(0.5, alpha(th.teal, 0.95), 1.6);
    // Real axis
    const [, yAxis] = toPx(0, 0);
    if (yAxis > 0 && yAxis < H) {
      g.strokeStyle = alpha('#ffffff', 0.25);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, yAxis);
      g.lineTo(W, yAxis);
      g.stroke();
    }
    // Pole marker
    const [pxp, pyp] = toPx(1, 0);
    if (pxp > 0 && pxp < W && pyp > 0 && pyp < H) {
      g.strokeStyle = th.ink;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(pxp, pyp, 6, 0, Math.PI * 2);
      g.stroke();
      label(g, 'pole', pxp + 9, pyp - 9, th.ink);
    }
    // Label for the critical line
    const [xl] = toPx(0.5, 0);
    if (xl > 0 && xl < W) label(g, 'Re(s) = ½', xl + 8, 16, th.teal);

    // Axis ticks
    const s0 = toS(0, H);
    const s1 = toS(W, 0);
    g.font = `12px ${th.fontSans}`;
    g.fillStyle = alpha(th.bgSunken, 0.75);
    g.fillRect(0, H - 22, W, 22);
    g.fillRect(0, 0, 40, H - 22);
    g.fillStyle = th.inkMuted;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const v of ticks(s0[0], s1[0], Math.max(4, Math.round(W / 110)))) {
      const [x] = toPx(v, 0);
      if (x > 48) g.fillText(fmt(v), x, H - 11);
    }
    g.textAlign = 'right';
    for (const v of ticks(s0[1], s1[1], Math.max(3, Math.round(H / 80)))) {
      const [, y] = toPx(0, v);
      if (y < H - 28 && y > 8) g.fillText(`${fmt(v)}i`, 34, y);
    }

    if (hover) {
      const [hx, hy] = toPx(hover.s[0], hover.s[1]);
      g.strokeStyle = th.ink;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(hx, hy, 4, 0, Math.PI * 2);
      g.stroke();
    }
  };

  // ---- Interaction ------------------------------------------------------------
  const drag = useRef<{ x: number; y: number } | null>(null);
  const updateHover = (px: number, py: number) => {
    const s = toS(px, py);
    const z = zeta({ re: s[0], im: s[1] });
    setHover({ s, z: [z.re, z.im] });
  };
  const pan = (dx: number, dy: number) => {
    ctl.target = { ...ctl.target, cx: ctl.target.cx - dx * u, cy: ctl.target.cy + dy * u };
    cur.current = { ...cur.current, cx: cur.current.cx - dx * u, cy: cur.current.cy + dy * u };
    force();
  };

  return (
    <div style={{ position: 'relative', width: W, height: H }}>
      <Canvas2D
        width={W}
        height={H}
        draw={draw}
        tabIndex={0}
        label="Domain coloring of the Riemann zeta function. Use arrow keys to pan and plus or minus to zoom."
        style={{ cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          updateHover(e.clientX - r.left, e.clientY - r.top);
          if (e.pointerType === 'touch') return; // touch: tap reads values, page still scrolls
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (drag.current) {
            pan(e.clientX - drag.current.x, e.clientY - drag.current.y);
            drag.current = { x: e.clientX, y: e.clientY };
          } else if (e.pointerType !== 'touch') {
            updateHover(e.clientX - r.left, e.clientY - r.top);
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={(e) => e.pointerType !== 'touch' && setHover(null)}
        onKeyDown={(e) => {
          const step = Math.min(W, H) * 0.12;
          const k: Record<string, () => void> = {
            ArrowLeft: () => pan(step, 0),
            ArrowRight: () => pan(-step, 0),
            ArrowUp: () => pan(0, step),
            ArrowDown: () => pan(0, -step),
            '+': () => ((ctl.target = { ...ctl.target, h: ctl.target.h * 0.7 }), force()),
            '=': () => ((ctl.target = { ...ctl.target, h: ctl.target.h * 0.7 }), force()),
            '-': () => ((ctl.target = { ...ctl.target, h: ctl.target.h / 0.7 }), force()),
          };
          if (k[e.key]) {
            e.preventDefault();
            k[e.key]();
          }
        }}
      />
      <div className="zeta-readout" aria-live="off">
        {hover ? (
          <>
            s = {hover.s[0].toFixed(3)} {hover.s[1] < 0 ? '−' : '+'} {Math.abs(hover.s[1]).toFixed(3)}i
            <br />
            |ζ(s)| = {fmtMag(Math.hypot(hover.z[0], hover.z[1]))}
          </>
        ) : (
          <>Hover to read ζ(s)</>
        )}
      </div>
    </div>
  );
}

function sameView(a: View, b: View) {
  return a.cx === b.cx && a.cy === b.cy && a.h === b.h;
}

function fmtMag(m: number) {
  if (!Number.isFinite(m)) return '∞';
  if (m !== 0 && (m < 1e-3 || m >= 1e5)) return m.toExponential(2);
  return m.toFixed(4);
}

function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
  g.save();
  g.font = `600 12px ${theme().fontSans}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = alpha(theme().bgSunken, 0.8);
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
  g.restore();
}
