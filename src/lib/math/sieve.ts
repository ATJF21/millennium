// Segmented sieve and the normalized prime-counting error (ψ(x) − x)/√x.
// Used at build time (scripts/psi-error.mjs) to go far past what fits in a
// browser, and in tests.

import { primesUpTo } from './primes.ts';

/** Call cb(p) for every prime p ≤ limit, in increasing order. Memory: O(√limit + segment). */
export function forEachPrime(limit: number, cb: (p: number) => void, segOdds = 1 << 19): void {
  if (limit < 2) return;
  cb(2);
  const small = primesUpTo(Math.floor(Math.sqrt(limit))).filter((p) => p > 2);
  const seg = new Uint8Array(segOdds); // seg[i] ↔ odd number lo + 2i
  for (let lo = 3; lo <= limit; lo += 2 * segOdds) {
    const hi = Math.min(limit, lo + 2 * segOdds - 2);
    const n = ((hi - lo) >> 1) + 1;
    seg.fill(0, 0, n);
    for (const p of small) {
      if (p * p > hi) break;
      let start = Math.max(p * p, Math.ceil(lo / p) * p);
      if (start % 2 === 0) start += p;
      for (let m = (start - lo) / 2; m < n; m += p) seg[m] = 1;
    }
    for (let i = 0; i < n; i++) if (!seg[i]) cb(lo + 2 * i);
  }
}

export interface PsiErrorBins {
  x0: number;
  x1: number;
  bins: number;
  /** min and max of (ψ(x) − x)/√x over x in each log-spaced bin. */
  min: Float64Array;
  max: Float64Array;
  psiAtLimit: number;
  primeCount: number;
}

/**
 * Exact range of E(x) = (ψ(x) − x)/√x in each of `bins` log-spaced bins on
 * [x0, x1]. Between jumps of ψ, E is strictly decreasing in x, so its extreme
 * values in a bin occur at the bin edges or on either side of a jump. We
 * evaluate exactly those points, so the bands are exact (no sampling).
 */
export function psiErrorBins(x1: number, x0 = 10, bins = 1200): PsiErrorBins {
  const min = new Float64Array(bins).fill(Infinity);
  const max = new Float64Array(bins).fill(-Infinity);
  const L0 = Math.log(x0);
  const dl = (Math.log(x1) - L0) / bins;

  // Prime powers p^k (k ≥ 2) ≤ x1, sorted; they are merged into the prime stream.
  const powers: [number, number][] = [];
  for (const p of primesUpTo(Math.floor(Math.sqrt(x1)))) {
    const lp = Math.log(p);
    for (let q = p * p; q <= x1; q *= p) powers.push([q, lp]);
  }
  powers.sort((a, b) => a[0] - b[0]);
  let pi = 0;
  let edge = 0; // next bin edge index (0..bins)

  // Kahan-compensated running sum for ψ.
  let psi = 0;
  let comp = 0;
  const add = (w: number) => {
    const y = w - comp;
    const t = psi + y;
    comp = t - psi - y;
    psi = t;
  };
  const put = (b: number, v: number) => {
    if (b < 0 || b >= bins) return;
    if (v < min[b]) min[b] = v;
    if (v > max[b]) max[b] = v;
  };
  const binOf = (x: number) => Math.min(bins - 1, Math.floor((Math.log(x) - L0) / dl));
  const jump = (x: number, w: number) => {
    if (x >= x0) {
      const s = Math.sqrt(x);
      const b = binOf(x);
      put(b, (psi - x) / s);
      add(w);
      put(b, (psi - x) / s);
    } else add(w);
  };
  const flushBefore = (x: number) => {
    for (;;) {
      const nextPow = pi < powers.length ? powers[pi][0] : Infinity;
      const nextEdge = edge <= bins ? x0 * Math.exp(L0 * 0 + edge * dl) : Infinity;
      if (nextPow >= x && nextEdge >= x) return;
      if (nextEdge <= nextPow) {
        const v = (psi - nextEdge) / Math.sqrt(nextEdge);
        put(edge - 1, v);
        put(edge, v);
        edge++;
      } else {
        jump(nextPow, powers[pi][1]);
        pi++;
      }
    }
  };

  let primeCount = 0;
  forEachPrime(x1, (p) => {
    flushBefore(p);
    jump(p, Math.log(p));
    primeCount++;
  });
  flushBefore(Infinity);
  return { x0, x1, bins, min, max, psiAtLimit: psi, primeCount };
}
