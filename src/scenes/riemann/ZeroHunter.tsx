// Challenge: walk up the critical line watching only the path of ζ(½ + it)
// and call out each moment it passes through 0. Scored against the true
// zeros (first five). Real values throughout.

import { useEffect, useMemo, useRef, useState } from 'react';
import zerosData from '~/data/zeta-zeros.json';
import { zeta } from '~/lib/math/zeta';
import { Canvas2D } from '../core/Canvas2D';
import { Challenge, type ChallengeApi } from '../core/Challenge';
import { useFrame } from '../core/hooks';
import { slider } from '../core/params';
import { linear } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const TARGETS: number[] = zerosData.gamma.slice(0, 5);
const TMAX = 35;
const DT = 0.01;
const TOL = 0.4; // a call counts if within ±0.4 of a zero
const SPEED = 1.1; // t per second while playing

const params = {
  t: slider('Height t', 0, TMAX, 0, { step: 0.01, ease: false, format: (v) => v.toFixed(2) }),
};
type P = typeof params;

interface Call {
  t: number;
  hit: number | null; // index of the zero it found
}

export function ZeroHunter() {
  return (
    <Challenge
      chapter="riemann"
      id="zero-hunter"
      title="Zero hunter"
      scoreLabel="points"
      goal={
        <>
          Walk up the critical line. Press <b>Zero!</b> (or Space) each time the path passes through
          the origin. Find all five zeros below t = 35, each within ±{TOL}.
        </>
      }
      takeaway={<>Every one of them sits exactly on the line Re(s) = ½.</>}
    >
      {(api) => <HunterScene api={api} />}
    </Challenge>
  );
}

function HunterScene({ api }: { api: ChallengeApi }) {
  const callRef = useRef<() => void>(() => {});
  return (
    <Scene
      params={params}
      aspect={16 / 8}
      mobileAspect={4 / 5}
      playable
      actions={() => [{ label: 'Zero!', onClick: () => callRef.current() }]}
      caption={<>Play walks upward at a steady pace; you can also drag the t slider.</>}
      footnote={<>Path computed exactly; zeros are revealed only when you find or pass them.</>}
    >
      {(ctx) => <Inner ctx={ctx} api={api} callRef={callRef} />}
    </Scene>
  );
}

function Inner({
  ctx,
  api,
  callRef,
}: {
  ctx: SceneCtx<P>;
  api: ChallengeApi;
  callRef: React.MutableRefObject<() => void>;
}) {
  const { width: W, height: H } = ctx;
  const th = theme();
  const t = ctx.params.t;
  const [calls, setCalls] = useState<Call[]>([]);

  useEffect(() => setCalls([]), [ctx.resetCount]);

  useFrame(
    (dt) => {
      const next = ctx.target.t + dt * SPEED;
      if (next >= TMAX) {
        ctx.set('t', TMAX);
        ctx.setPlaying(false);
      } else ctx.set('t', next);
    },
    ctx.playing && ctx.active,
  );

  const found = new Map<number, number>(); // zero index → error
  for (const c of calls) if (c.hit != null) found.set(c.hit, Math.abs(c.t - TARGETS[c.hit]));

  callRef.current = () => {
    const tt = ctx.target.t;
    let best = -1;
    let bestD = Infinity;
    TARGETS.forEach((g, i) => {
      const d = Math.abs(tt - g);
      if (!found.has(i) && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    setCalls((cs) => [...cs, { t: tt, hit: bestD <= TOL ? best : null }]);
  };

  const score = Math.round(
    [...found.values()].reduce((s, e) => s + 100 * (1 - e / TOL), 0) -
      10 * calls.filter((c) => c.hit == null).length,
  );
  const { win } = api;
  useEffect(() => {
    if (found.size === TARGETS.length) win({ score: Math.max(0, score) });
  }, [found.size, score, win]);

  const path = useMemo(() => {
    const n = Math.round(TMAX / DT) + 1;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let i = 0; i < n; i++) {
      const z = zeta({ re: 0.5, im: i * DT });
      re[i] = z.re;
      im[i] = z.im;
      x0 = Math.min(x0, z.re); x1 = Math.max(x1, z.re);
      y0 = Math.min(y0, z.im); y1 = Math.max(y1, z.im);
    }
    return { re, im, n, box: { x0, x1, y0, y1 } };
  }, []);

  const stripH = 56;
  const draw = (g: CanvasRenderingContext2D) => {
    const iEnd = Math.min(path.n - 1, Math.floor(t / DT));
    const { x0, x1, y0, y1 } = path.box;
    const k = Math.min((W - 40) / (x1 - x0), (H - stripH - 40) / (y1 - y0));
    const cx = W / 2, cy = (H - stripH) / 2;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const P = (re: number, im: number): [number, number] => [cx + (re - mx) * k, cy - (im - my) * k];
    const [ox, oy] = P(0, 0);
    g.strokeStyle = alpha(th.rule, 0.9);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(P(x0, 0)[0] - 10, oy); g.lineTo(P(x1, 0)[0] + 10, oy);
    g.moveTo(ox, P(0, y1)[1] - 10); g.lineTo(ox, P(0, y0)[1] + 10);
    g.stroke();
    g.strokeStyle = th.teal;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ox, oy, 6, 0, Math.PI * 2);
    g.stroke();

    // Recent path bright, older faint
    const tail = Math.round(6 / DT);
    for (let pass = 0; pass < 2; pass++) {
      const a = pass === 0 ? 0 : Math.max(0, iEnd - tail);
      const b = pass === 0 ? Math.max(0, iEnd - tail) : iEnd;
      if (b <= a) continue;
      g.strokeStyle = pass === 0 ? alpha(th.blue, 0.22) : th.blue;
      g.lineWidth = pass === 0 ? 1.2 : 2;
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
    g.beginPath();
    g.arc(hx, hy, 5, 0, Math.PI * 2);
    g.fill();

    // t strip with calls and revealed zeros
    const top = H - stripH;
    const xs = linear([0, TMAX], [24, W - 24]);
    const yl = top + 28;
    g.strokeStyle = th.rule;
    g.beginPath();
    g.moveTo(xs(0), yl); g.lineTo(xs(TMAX), yl);
    g.stroke();
    g.fillStyle = th.inkFaint;
    g.font = `11px ${th.fontSans}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let v = 0; v <= TMAX; v += 5) g.fillText(String(v), xs(v), yl + 8);
    for (const c of calls) {
      g.strokeStyle = c.hit != null ? th.teal : alpha(th.rose, 0.8);
      g.beginPath();
      g.moveTo(xs(c.t), yl - 9); g.lineTo(xs(c.t), yl + 3);
      g.stroke();
    }
    TARGETS.forEach((gm, i) => {
      if (found.has(i)) {
        g.fillStyle = th.teal;
        g.beginPath();
        g.arc(xs(gm), yl, 4, 0, Math.PI * 2);
        g.fill();
        g.fillText(`±${found.get(i)!.toFixed(2)}`, xs(gm), yl - 24);
      } else if (ctx.target.t > gm + TOL) {
        g.strokeStyle = th.rose;
        g.lineWidth = 1.6;
        const X = xs(gm);
        g.beginPath();
        g.moveTo(X - 4, yl - 4); g.lineTo(X + 4, yl + 4);
        g.moveTo(X + 4, yl - 4); g.lineTo(X - 4, yl + 4);
        g.stroke();
        g.lineWidth = 1;
      }
    });
    g.strokeStyle = th.gold;
    g.beginPath();
    g.moveTo(xs(t), yl - 12); g.lineTo(xs(t), yl + 6);
    g.stroke();
    g.textAlign = 'left';
    g.fillStyle = th.inkMuted;
    g.font = `12px ${th.fontSans}`;
    g.fillText(`found ${found.size}/5 · score ${Math.max(0, score)}`, 12, 10);
  };

  return (
    <Canvas2D
      width={W}
      height={H}
      draw={draw}
      tabIndex={0}
      label={`Path of zeta along the critical line up to height ${t.toFixed(1)}. Found ${found.size} of 5 zeros. Press space to call a zero.`}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          callRef.current();
        }
      }}
    />
  );
}
