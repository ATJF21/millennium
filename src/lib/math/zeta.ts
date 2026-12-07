// The Riemann zeta function, computed for real (no faking) in double precision.
//
// Method: Euler–Maclaurin summation for Re(s) >= 0, and the functional
// equation ζ(s) = 2^s π^(s-1) sin(πs/2) Γ(1-s) ζ(1-s) for Re(s) < 0.
// Accuracy is ~1e-12 relative for |Im s| up to a few thousand, which is far
// beyond what the visualizations need. The functional-equation branch
// overflows past |Im s| ≈ 400; the scenes never go there.

import { type C, add, div, exp, log, mul, rpow, sin, sub } from './complex.ts';

// Bernoulli numbers B_2, B_4, …, B_24.
const B2K = [
  1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510, 43867 / 798,
  -174611 / 330, 854513 / 138, -236364091 / 2730,
];
const M = B2K.length;
// B_2k / (2k)!
const B2K_FACT = B2K.map((b, i) => {
  let f = 1;
  for (let j = 2; j <= 2 * (i + 1); j++) f *= j;
  return b / f;
});

const LOG_TABLE: number[] = [0, 0];
function logn(n: number): number {
  while (LOG_TABLE.length <= n) LOG_TABLE.push(Math.log(LOG_TABLE.length));
  return LOG_TABLE[n];
}

/** Euler–Maclaurin. Valid for Re(s) > -(2M+1); we only call it for Re(s) >= 0. */
function zetaEM(s: C): C {
  const sigma = s.re;
  const t = s.im;
  // Each correction term shrinks by roughly |s + 2k|^2 / (2πN)^2, so N must
  // grow with |s|. This choice keeps the last term below ~1e-13.
  const N = Math.max(10, Math.ceil(0.5 * (Math.abs(t) + Math.abs(sigma)) + 2 * M));

  let re = 0;
  let im = 0;
  for (let n = 1; n < N; n++) {
    const ln = logn(n);
    const m = Math.exp(-sigma * ln);
    re += m * Math.cos(t * ln);
    im -= m * Math.sin(t * ln);
  }
  const negS: C = { re: -sigma, im: -t };
  const Nps = rpow(N, negS); // N^{-s}
  // N^{1-s}/(s-1)
  const tail = div({ re: Nps.re * N, im: Nps.im * N }, { re: sigma - 1, im: t });
  re += tail.re + Nps.re / 2;
  im += tail.im + Nps.im / 2;

  // Σ B_2k/(2k)! · s(s+1)…(s+2k-2) · N^{-s-2k+1}
  let poch: C = { re: sigma, im: t };
  let pw: C = { re: Nps.re / N, im: Nps.im / N }; // N^{-s-1}
  const invN2 = 1 / (N * N);
  for (let k = 0; k < M; k++) {
    const term = mul(poch, pw);
    re += B2K_FACT[k] * term.re;
    im += B2K_FACT[k] * term.im;
    const a = { re: sigma + 2 * k + 1, im: t };
    const b = { re: sigma + 2 * k + 2, im: t };
    poch = mul(poch, mul(a, b));
    pw = { re: pw.re * invN2, im: pw.im * invN2 };
  }
  return { re, im };
}

/** log Γ(z) for Re(z) > 0, continuous branch (Stirling series after shifting). */
export function logGamma(z: C): C {
  let shift: C = { re: 0, im: 0 };
  let w = z;
  while (w.re < 12) {
    shift = add(shift, log(w));
    w = { re: w.re + 1, im: w.im };
  }
  // (w - 1/2) log w - w + ½ log 2π + Σ B_2k / (2k(2k-1) w^{2k-1})
  const lw = log(w);
  let r = sub(mul({ re: w.re - 0.5, im: w.im }, lw), w);
  r = { re: r.re + 0.5 * Math.log(2 * Math.PI), im: r.im };
  const winv = div({ re: 1, im: 0 }, w);
  const winv2 = mul(winv, winv);
  let p = winv;
  for (let k = 1; k <= 8; k++) {
    const coef = B2K[k - 1] / (2 * k * (2 * k - 1));
    r = { re: r.re + coef * p.re, im: r.im + coef * p.im };
    p = mul(p, winv2);
  }
  return sub(r, shift);
}

/** ζ(s) for any complex s ≠ 1. */
export function zeta(s: C): C {
  if (s.re >= 0) return zetaEM(s);
  // Functional equation.
  const oneMinusS: C = { re: 1 - s.re, im: -s.im };
  const z1 = zetaEM(oneMinusS);
  const g = exp(logGamma(oneMinusS));
  const a = rpow(2, s);
  const b = rpow(Math.PI, { re: s.re - 1, im: s.im });
  const sn = sin({ re: (Math.PI * s.re) / 2, im: (Math.PI * s.im) / 2 });
  return mul(mul(mul(a, b), mul(sn, g)), z1);
}

/** Riemann–Siegel theta: θ(t) = arg Γ(1/4 + it/2) − (t/2) log π (continuous). */
export function theta(t: number): number {
  return logGamma({ re: 0.25, im: t / 2 }).im - (t / 2) * Math.log(Math.PI);
}

/** Hardy's Z function: real-valued, |Z(t)| = |ζ(1/2+it)|, sign changes at zeros. */
export function hardyZ(t: number): number {
  const z = zeta({ re: 0.5, im: t });
  const th = theta(t);
  return Math.cos(th) * z.re - Math.sin(th) * z.im;
}

/** ζ(s) for real s > 1 by direct Euler–Maclaurin (convenience). */
export function zetaReal(s: number): number {
  return zetaEM({ re: s, im: 0 }).re;
}

/**
 * Find zeros of Z(t) on (t0, t1] by scanning for sign changes and refining
 * with bisection. `step` must be smaller than the closest pair of zeros;
 * callers verify completeness against the Riemann–von Mangoldt count.
 */
export function findZeros(t0: number, t1: number, step = 0.02, tol = 1e-12): number[] {
  const zeros: number[] = [];
  let a = t0;
  let za = hardyZ(a);
  while (a < t1) {
    const b = Math.min(a + step, t1);
    const zb = hardyZ(b);
    if (za === 0) zeros.push(a);
    else if (za * zb < 0) {
      let lo = a;
      let hi = b;
      let zlo = za;
      while (hi - lo > tol) {
        const mid = 0.5 * (lo + hi);
        const zm = hardyZ(mid);
        if (zm * zlo <= 0) hi = mid;
        else {
          lo = mid;
          zlo = zm;
        }
      }
      zeros.push(0.5 * (lo + hi));
    }
    a = b;
    za = zb;
  }
  return zeros;
}

/** Smooth part of the zero-counting function: N(T) ≈ θ(T)/π + 1. */
export function smoothZeroCount(T: number): number {
  return theta(T) / Math.PI + 1;
}
