// Small animated emblems for the seven home-page tiles. Plain canvas, no
// framework. Each glyph is drawn from the real object where that's cheap:
// the explicit formula with real zeta zeros, real chord-and-tangent addition
// on an elliptic curve, a real torus, etc. They animate only while visible,
// and draw one still frame under prefers-reduced-motion.

import zerosData from '~/data/zeta-zeros.json';
import { psiMain, zeroWave } from '~/lib/math/explicit';
import { psiSteps } from '~/lib/math/primes';
import { theme, alpha, type Theme } from '~/scenes/core/theme';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, t: number, th: Theme) => void;

const GAMMA = zerosData.gamma.slice(0, 60);
const STEPS = psiSteps(40);
const tri = (t: number, period: number) => {
  const u = (t / period) % 1;
  return u < 0.5 ? u * 2 : 2 - u * 2;
};
const ease = (u: number) => u * u * (3 - 2 * u);

// Riemann: ψ(x) and its explicit-formula reconstruction from k real zeros.
const riemann: Draw = (g, w, h, t, th) => {
  const x0 = 1.5;
  const x1 = 34;
  const X = (x: number) => 12 + ((x - x0) / (x1 - x0)) * (w - 24);
  const Y = (y: number) => h - 12 - (y / 36) * (h - 24);
  g.strokeStyle = alpha(th.gold, 0.9);
  g.lineWidth = 2;
  g.beginPath();
  let prev = 0;
  g.moveTo(X(x0), Y(0));
  for (let i = 0; i < STEPS.x.length; i++) {
    const x = STEPS.x[i];
    if (x > x1) break;
    g.lineTo(X(x), Y(prev));
    g.lineTo(X(x), Y(STEPS.psi[i]));
    prev = STEPS.psi[i];
  }
  g.lineTo(X(x1), Y(prev));
  g.stroke();
  const k = Math.round(ease(tri(t, 9)) * GAMMA.length);
  g.strokeStyle = th.blue;
  g.lineWidth = 1.6;
  g.beginPath();
  const n = 220;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    let v = psiMain(x);
    for (let q = 0; q < k; q++) v -= zeroWave(x, GAMMA[q]);
    if (i === 0) g.moveTo(X(x), Y(v));
    else g.lineTo(X(x), Y(v));
  }
  g.stroke();
  g.fillStyle = th.inkFaint;
  g.font = `11px ${th.fontMono}`;
  g.fillText(`${k} zeros`, w - 66, 18);
};

// P vs NP: a tour through a graph is found edge by edge (slow), then checked
// at a glance (fast).
const NODES = [
  [0.1, 0.55], [0.24, 0.2], [0.42, 0.72], [0.5, 0.28], [0.66, 0.6],
  [0.78, 0.18], [0.9, 0.5], [0.33, 0.45], [0.6, 0.85], [0.75, 0.4],
];
const EDGES = [
  [0, 1], [0, 7], [1, 3], [1, 7], [2, 7], [2, 8], [3, 7], [3, 5], [3, 9], [4, 9],
  [4, 8], [4, 2], [5, 9], [5, 6], [6, 9], [6, 8], [0, 2], [3, 4],
];
const TOUR = [0, 1, 3, 5, 6, 9, 4, 8, 2, 7, 0];
const pvsnp: Draw = (g, w, h, t, th) => {
  const P = (i: number) => [16 + NODES[i][0] * (w - 32), 10 + NODES[i][1] * (h - 20)] as const;
  g.lineWidth = 1;
  g.strokeStyle = alpha(th.inkFaint, 0.7);
  for (const [a, b] of EDGES) {
    g.beginPath();
    g.moveTo(...P(a));
    g.lineTo(...P(b));
    g.stroke();
  }
  const cycle = 7;
  const u = (t % cycle) / cycle;
  const shown = Math.min(TOUR.length - 1, Math.floor((u / 0.75) * (TOUR.length - 1)));
  const checked = u > 0.8;
  g.lineWidth = 2.4;
  g.strokeStyle = checked ? th.teal : th.gold;
  g.beginPath();
  g.moveTo(...P(TOUR[0]));
  for (let i = 1; i <= shown; i++) g.lineTo(...P(TOUR[i]));
  g.stroke();
  for (let i = 0; i < NODES.length; i++) {
    const [x, y] = P(i);
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fillStyle = TOUR.slice(0, shown + 1).includes(i) ? (checked ? th.teal : th.gold) : th.inkMuted;
    g.fill();
  }
  g.fillStyle = th.inkFaint;
  g.font = `11px ${th.fontMono}`;
  g.fillText(checked ? 'verified ✓' : 'searching…', w - 84, 18);
};

// Poincaré: on a sphere every loop slides off and shrinks to a point.
const poincare: Draw = (g, w, h, t, th) => {
  const cx = w / 2;
  const cy = h / 2 + 4;
  const R = h * 0.42;
  const tilt = 0.32;
  g.lineWidth = 1;
  g.strokeStyle = alpha(th.inkFaint, 0.8);
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
  for (const lat of [-0.9, -0.45, 0.45, 0.9]) {
    g.beginPath();
    g.ellipse(cx, cy - R * Math.sin(lat), R * Math.cos(lat), R * Math.cos(lat) * tilt, 0, 0, Math.PI * 2);
    g.stroke();
  }
  const u = (t % 5) / 5;
  const lat = ease(Math.min(1, u / 0.85)) * (Math.PI / 2);
  const rx = R * Math.cos(lat);
  const y = cy - R * Math.sin(lat);
  g.lineWidth = 2.4;
  g.strokeStyle = alpha(th.gold, 1 - Math.max(0, (u - 0.85) / 0.15));
  g.beginPath();
  g.ellipse(cx, y, Math.max(rx, 0.01), Math.max(rx * tilt, 0.01), 0, 0, Math.PI);
  g.stroke();
  g.setLineDash([3, 3]);
  g.beginPath();
  g.ellipse(cx, y, Math.max(rx, 0.01), Math.max(rx * tilt, 0.01), 0, Math.PI, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  if (u > 0.8) {
    g.fillStyle = th.teal;
    g.beginPath();
    g.arc(cx, cy - R, 3.5, 0, Math.PI * 2);
    g.fill();
  }
};

// Navier–Stokes: tracer particles carried by two counter-rotating vortices
// in a uniform stream (an exact, smooth velocity field).
let particles: { x: number; y: number; age: number }[] = [];
const navier: Draw = (g, w, h, t, th) => {
  if (particles.length === 0)
    particles = Array.from({ length: 240 }, (_, i) => ({ x: (i * 0.618) % 1, y: ((i * 0.377) % 1), age: i % 60 }));
  const vort = [
    { x: 0.38 + 0.04 * Math.sin(t * 0.5), y: 0.35, s: 0.035 },
    { x: 0.62 - 0.04 * Math.sin(t * 0.5), y: 0.65, s: -0.035 },
  ];
  const vel = (x: number, y: number) => {
    let u = 0.12;
    let v = 0;
    for (const c of vort) {
      const dx = (x - c.x) * (w / h);
      const dy = y - c.y;
      const r2 = dx * dx + dy * dy + 0.004;
      const f = (c.s / r2) * (1 - Math.exp(-r2 / 0.01));
      u += -dy * f;
      v += dx * f;
    }
    return [u, v];
  };
  g.lineWidth = 1.3;
  for (const p of particles) {
    const [u, v] = vel(p.x, p.y);
    const nx = p.x + u * 0.016;
    const ny = p.y + v * 0.016;
    const speed = Math.hypot(u, v);
    g.strokeStyle = alpha(speed > 0.25 ? th.teal : th.blue, Math.min(1, p.age / 20) * 0.9);
    g.beginPath();
    g.moveTo(p.x * w, p.y * h);
    g.lineTo(nx * w, ny * h);
    g.stroke();
    p.x = nx;
    p.y = ny;
    p.age++;
    if (p.x > 1.02 || p.y < -0.02 || p.y > 1.02 || p.age > 400) {
      p.x = -0.02;
      p.y = Math.random();
      p.age = 0;
    }
  }
};

// Yang–Mills: a lattice gauge field. Each plaquette's color is its holonomy
// phase, drifting smoothly; the bright pulse is a lump of field energy.
const yangmills: Draw = (g, w, h, t, th) => {
  const nx = 14;
  const ny = 6;
  const s = Math.min((w - 24) / nx, (h - 16) / ny);
  const ox = (w - s * nx) / 2;
  const oy = (h - s * ny) / 2;
  const cols = [th.blue, th.teal, th.gold];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const phase =
        Math.sin(i * 0.7 + t * 0.9) + Math.cos(j * 0.9 - t * 0.6) + Math.sin((i + j) * 0.4 + t * 0.4);
      const c = cols[Math.abs(Math.floor(phase * 1.2)) % 3];
      const pulse = Math.exp(-(((i - 7 - 5 * Math.sin(t * 0.35)) ** 2 + (j - 3) ** 2) / 4));
      g.fillStyle = alpha(c, 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(phase * 2)) + 0.5 * pulse);
      g.fillRect(ox + i * s + 1.5, oy + j * s + 1.5, s - 3, s - 3);
    }
  }
  g.strokeStyle = alpha(th.inkFaint, 0.6);
  g.lineWidth = 1;
  g.strokeRect(ox, oy, s * nx, s * ny);
};

// BSD: chord-and-tangent addition on y² = x³ − x + 1.
const bsd: Draw = (g, w, h, t, th) => {
  const k = Math.min(w / 6, h / 7.4);
  const X = (x: number) => w / 2 - 0.3 * k + x * k;
  const Y = (y: number) => h / 2 - y * k;
  const f = (x: number) => x * x * x - x + 1;
  const x0 = -1.3247;
  g.strokeStyle = th.blue;
  g.lineWidth = 2;
  for (const sgn of [1, -1]) {
    g.beginPath();
    for (let i = 0; i <= 200; i++) {
      const x = x0 + (i / 200) ** 2 * 3.6;
      const y = sgn * Math.sqrt(Math.max(0, f(x)));
      if (i === 0) g.moveTo(X(x), Y(y));
      else g.lineTo(X(x), Y(y));
    }
    g.stroke();
  }
  const x1 = -0.9 + 0.7 * Math.sin(t * 0.6);
  const P = [x1, Math.sqrt(f(x1))];
  const Q = [1.3, -Math.sqrt(f(1.3))];
  const m = (Q[1] - P[1]) / (Q[0] - P[0]);
  const x3 = m * m - P[0] - Q[0];
  const y3 = P[1] + m * (x3 - P[0]);
  g.strokeStyle = alpha(th.inkMuted, 0.7);
  g.lineWidth = 1;
  g.beginPath();
  const xa = Math.min(P[0], Q[0], x3) - 0.4;
  const xb = Math.max(P[0], Q[0], x3) + 0.4;
  g.moveTo(X(xa), Y(P[1] + m * (xa - P[0])));
  g.lineTo(X(xb), Y(P[1] + m * (xb - P[0])));
  g.stroke();
  g.setLineDash([3, 3]);
  g.beginPath();
  g.moveTo(X(x3), Y(y3));
  g.lineTo(X(x3), Y(-y3));
  g.stroke();
  g.setLineDash([]);
  const dot = (x: number, y: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(X(x), Y(y), 4, 0, Math.PI * 2);
    g.fill();
  };
  dot(P[0], P[1], th.gold);
  dot(Q[0], Q[1], th.gold);
  dot(x3, -y3, th.teal);
  g.fillStyle = th.inkFaint;
  g.font = `11px ${th.fontMono}`;
  g.fillText('P + Q', X(x3) + 7, Y(-y3) + 4);
};

// Hodge: a turning torus with one of its loops (a cycle) picked out.
const hodge: Draw = (g, w, h, t, th) => {
  const R = 1;
  const r = 0.42;
  const a = t * 0.4;
  const tilt = 1.05;
  const scale = Math.min(w / 3.4, h / 2.9);
  const proj = (u: number, v: number) => {
    let x = (R + r * Math.cos(v)) * Math.cos(u);
    let y = (R + r * Math.cos(v)) * Math.sin(u);
    let z = r * Math.sin(v);
    [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    [y, z] = [y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
    return [w / 2 + x * scale, h / 2 - z * scale, y] as const;
  };
  const line = (pts: (readonly [number, number, number])[], c: string, lw: number, depth = true) => {
    g.lineWidth = lw;
    for (let i = 1; i < pts.length; i++) {
      const d = (pts[i][2] + 1.5) / 3;
      g.strokeStyle = alpha(c, depth ? 0.15 + 0.55 * (1 - d) : 1);
      g.beginPath();
      g.moveTo(pts[i - 1][0], pts[i - 1][1]);
      g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();
    }
  };
  for (let k = 0; k < 18; k++) {
    const u = (k / 18) * Math.PI * 2;
    line(Array.from({ length: 33 }, (_, i) => proj(u, (i / 32) * Math.PI * 2)), th.blue, 1);
  }
  for (let k = 0; k < 6; k++) {
    const v = (k / 6) * Math.PI * 2;
    line(Array.from({ length: 65 }, (_, i) => proj((i / 64) * Math.PI * 2, v)), th.blue, 1);
  }
  line(Array.from({ length: 65 }, (_, i) => proj((i / 64) * Math.PI * 2, Math.PI / 2)), th.gold, 2.2, false);
};

const GLYPHS: Record<string, Draw> = {
  riemann,
  'p-vs-np': pvsnp,
  poincare,
  'navier-stokes': navier,
  'yang-mills': yangmills,
  bsd,
  hodge,
};
const TRAILS = new Set(['navier-stokes']);

export function mountGlyphs(root: ParentNode = document) {
  const reduced = (() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  })();
  const th = theme();
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-glyph]').forEach((cv) => {
    const draw = GLYPHS[cv.dataset.glyph ?? ''];
    const g = cv.getContext('2d');
    if (!draw || !g) return;
    let w = 0;
    let h = 0;
    const size = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const trails = TRAILS.has(cv.dataset.glyph ?? '');
    const frame = (t: number) => {
      if (trails) {
        g.fillStyle = alpha(th.bgRaised, 0.12);
        g.fillRect(0, 0, w, h);
      } else g.clearRect(0, 0, w, h);
      draw(g, w, h, t, th);
    };
    if (reduced) {
      if (trails) for (let i = 0; i < 90; i++) frame(i / 60);
      else frame(cv.dataset.glyph === 'riemann' ? 4.5 : 3.2);
      return;
    }
    let raf = 0;
    let visible = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      frame((now - t0) / 1000);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    }).observe(cv);
    new ResizeObserver(size).observe(cv);
  });
}
