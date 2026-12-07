// Small 2D plotting helpers for canvas scenes: scales, ticks, axes.

import { alpha, type Theme } from './theme.ts';

export interface Scale {
  (v: number): number;
  invert(px: number): number;
  domain: [number, number];
  range: [number, number];
}

export function linear(domain: [number, number], range: [number, number]): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const k = (r1 - r0) / (d1 - d0);
  const s = ((v: number) => r0 + (v - d0) * k) as Scale;
  s.invert = (px) => d0 + (px - r0) / k;
  s.domain = domain;
  s.range = range;
  return s;
}

export function logScale(domain: [number, number], range: [number, number]): Scale {
  const l0 = Math.log(domain[0]);
  const l1 = Math.log(domain[1]);
  const inner = linear([l0, l1], range);
  const s = ((v: number) => inner(Math.log(v))) as Scale;
  s.invert = (px) => Math.exp(inner.invert(px));
  s.domain = domain;
  s.range = range;
  return s;
}

/** "Nice" tick values covering [a, b], about `count` of them. */
export function ticks(a: number, b: number, count = 5): number[] {
  const span = b - a;
  if (span <= 0) return [a];
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-9; v += step) {
    out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  }
  return out;
}

/** Powers of ten within [a, b] (for log axes). */
export function logTicks(a: number, b: number): number[] {
  const out: number[] = [];
  for (let e = Math.ceil(Math.log10(a)); e <= Math.floor(Math.log10(b)); e++) out.push(10 ** e);
  return out;
}

export function fmt(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e6) {
    const e = Math.floor(Math.log10(a));
    const m = v / 10 ** e;
    return Math.abs(m - 1) < 1e-9 ? `10^${e}` : `${+m.toFixed(2)}·10^${e}`;
  }
  if (a >= 1000) return Math.round(v).toLocaleString('en-US');
  if (a >= 10) return String(+v.toFixed(1));
  return String(+v.toFixed(2));
}

/** Render "10^6" with a real superscript. */
export function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  const m = text.match(/^(.*)\^(-?\d+)$/);
  if (!m) {
    ctx.fillText(text, x, y);
    return;
  }
  const [, base, exp] = m;
  const align = ctx.textAlign;
  const font = ctx.font;
  const bw = ctx.measureText(base).width;
  const small = font.replace(/(\d+(\.\d+)?)px/, (_, n) => `${Number(n) * 0.75}px`);
  ctx.font = small;
  const ew = ctx.measureText(exp).width;
  ctx.font = font;
  const total = bw + ew;
  const left = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  ctx.textAlign = 'left';
  ctx.fillText(base, left, y);
  ctx.font = small;
  ctx.fillText(exp, left + bw, y - 5);
  ctx.font = font;
  ctx.textAlign = align;
}

export interface AxesOpts {
  x: Scale;
  y: Scale;
  xTicks?: number[];
  yTicks?: number[];
  xLabel?: string;
  yLabel?: string;
  grid?: boolean;
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
}

export function drawAxes(ctx: CanvasRenderingContext2D, th: Theme, o: AxesOpts) {
  const [x0, x1] = o.x.range;
  const [y0, y1] = o.y.range; // y0 = bottom px, y1 = top px
  const xt = o.xTicks ?? ticks(o.x.domain[0], o.x.domain[1], 6);
  const yt = o.yTicks ?? ticks(o.y.domain[0], o.y.domain[1], 4);
  const xf = o.xFormat ?? fmt;
  const yf = o.yFormat ?? fmt;
  ctx.save();
  ctx.lineWidth = 1;
  if (o.grid !== false) {
    ctx.strokeStyle = alpha(th.rule, 0.55);
    ctx.beginPath();
    for (const v of yt) {
      const py = Math.round(o.y(v)) + 0.5;
      ctx.moveTo(x0, py);
      ctx.lineTo(x1, py);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = th.rule;
  ctx.beginPath();
  ctx.moveTo(x0, Math.round(y0) + 0.5);
  ctx.lineTo(x1, Math.round(y0) + 0.5);
  ctx.stroke();

  ctx.fillStyle = th.inkFaint;
  ctx.font = `12px ${th.fontSans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const v of xt) {
    const px = o.x(v);
    if (px < x0 - 1 || px > x1 + 1) continue;
    drawLabel(ctx, xf(v), px, y0 + 7);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const v of yt) {
    const py = o.y(v);
    if (py > y0 + 1 || py < y1 - 1) continue;
    drawLabel(ctx, yf(v), x0 - 8, py);
  }
  if (o.xLabel) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = th.inkMuted;
    ctx.font = `italic 13px ${th.fontSerif}`;
    ctx.fillText(o.xLabel, x1, y0 - 6);
  }
  if (o.yLabel) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = th.inkMuted;
    ctx.font = `italic 13px ${th.fontSerif}`;
    ctx.fillText(o.yLabel, x0 + 6, y1);
  }
  ctx.restore();
}

/** Draw a polyline from parallel arrays of pixel coordinates. */
export function polyline(ctx: CanvasRenderingContext2D, xs: ArrayLike<number>, ys: ArrayLike<number>) {
  ctx.beginPath();
  for (let i = 0; i < xs.length; i++) {
    if (i === 0) ctx.moveTo(xs[i], ys[i]);
    else ctx.lineTo(xs[i], ys[i]);
  }
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
