import { describe, expect, it } from 'vitest';
import { abs } from './complex.ts';
import { Li, li, primePiTable, psiSteps, riemannR } from './primes.ts';
import { findZeros, hardyZ, smoothZeroCount, theta, zeta } from './zeta.ts';

describe('zeta', () => {
  it('matches closed forms on the real line', () => {
    expect(zeta({ re: 2, im: 0 }).re).toBeCloseTo(Math.PI ** 2 / 6, 12);
    expect(zeta({ re: 4, im: 0 }).re).toBeCloseTo(Math.PI ** 4 / 90, 12);
    expect(zeta({ re: 0, im: 0 }).re).toBeCloseTo(-0.5, 12);
    expect(zeta({ re: -1, im: 0 }).re).toBeCloseTo(-1 / 12, 12);
    expect(zeta({ re: -3, im: 0 }).re).toBeCloseTo(1 / 120, 12);
  });

  it('has trivial zeros at negative even integers', () => {
    for (const s of [-2, -4, -6, -10]) expect(abs(zeta({ re: s, im: 0 }))).toBeLessThan(1e-10);
  });

  it('matches known value ζ(1/2) and is (nearly) zero at the first zero', () => {
    expect(zeta({ re: 0.5, im: 0 }).re).toBeCloseTo(-1.4603545088095868, 11);
    expect(abs(zeta({ re: 0.5, im: 14.134725141734693 }))).toBeLessThan(1e-10);
  });

  it('agrees with the functional-equation branch across Re(s)=0', () => {
    const a = zeta({ re: 1e-9, im: 20 });
    const b = zeta({ re: -1e-9, im: 20 });
    expect(abs({ re: a.re - b.re, im: a.im - b.im })).toBeLessThan(1e-7);
  });

  it('theta and Z behave', () => {
    // θ(t) ≈ t/2 log(t/2π) − t/2 − π/8 + 1/(48t) for large t
    const t = 1000;
    const approx = (t / 2) * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t);
    expect(theta(t)).toBeCloseTo(approx, 8);
    expect(Math.abs(hardyZ(14.134725141734693))).toBeLessThan(1e-10);
  });
});

describe('zeros', () => {
  // Published values (Odlyzko's tables; also in many textbooks).
  const known = [
    14.134725141734693, 21.022039638771555, 25.010857580145688, 30.424876125859513,
    32.935061587739189, 37.586178158825671, 40.918719012147495, 43.327073280914999,
    48.005150881167159, 49.773832477672302,
  ];
  it('finds the first ten zeros', () => {
    const z = findZeros(10, 50);
    expect(z.length).toBe(10);
    z.forEach((g, i) => expect(g).toBeCloseTo(known[i], 9));
  });
  it('counts 29 zeros below t = 100 (Riemann–von Mangoldt)', () => {
    expect(findZeros(10, 100).length).toBe(29);
    expect(Math.round(smoothZeroCount(100))).toBe(29);
  });
});

describe('primes', () => {
  it('π(x) matches known values', () => {
    const pi = primePiTable(10_000_000);
    expect(pi[100]).toBe(25);
    expect(pi[1000]).toBe(168);
    expect(pi[1_000_000]).toBe(78498);
    expect(pi[10_000_000]).toBe(664579);
  });
  it('li and R match known values', () => {
    expect(li(2)).toBeCloseTo(1.0451637801174927, 12);
    expect(li(1e6)).toBeCloseTo(78627.5491594622, 6);
    expect(Li(1e6)).toBeCloseTo(78626.50399568478, 6);
    expect(riemannR(1e6)).toBeCloseTo(78527.39942912770, 5);
  });
  it('ψ(x) ~ x', () => {
    const { x, psi } = psiSteps(100);
    expect(x[0]).toBe(2);
    expect(psi.at(-1)).toBeCloseTo(94.0453112293574, 9); // ψ(100) = log lcm(1..100), checked with exact integer lcm
  });
});

import { forEachPrime, psiErrorBins } from './sieve.ts';
import { zeroWave, zeroWaveAt, offLineShift } from './explicit.ts';

describe('segmented sieve', () => {
  it('counts primes like the simple sieve', () => {
    let n = 0;
    forEachPrime(10_000_000, () => n++, 1 << 12); // small segments to exercise boundaries
    expect(n).toBe(664579);
    let m = 0;
    forEachPrime(97, () => m++);
    expect(m).toBe(25);
  });

  it('normalized ψ error bins contain directly evaluated values', () => {
    const X = 200_000;
    const r = psiErrorBins(X, 10, 300);
    const { x, psi } = psiSteps(X);
    expect(r.psiAtLimit).toBeCloseTo(psi.at(-1)!, 6);
    const psiAt = (t: number) => {
      let lo = 0, hi = x.length; // count jumps ≤ t
      while (lo < hi) { const mid = (lo + hi) >> 1; if (x[mid] <= t) lo = mid + 1; else hi = mid; }
      return lo ? psi[lo - 1] : 0;
    };
    const L0 = Math.log(10), dl = (Math.log(X) - L0) / 300;
    for (let i = 0; i < 3000; i++) {
      const t = 10 * Math.exp(Math.random() * (Math.log(X) - L0));
      const v = (psiAt(t) - t) / Math.sqrt(t);
      const b = Math.min(299, Math.floor((Math.log(t) - L0) / dl));
      expect(v).toBeGreaterThanOrEqual(r.min[b] - 1e-9);
      expect(v).toBeLessThanOrEqual(r.max[b] + 1e-9);
    }
  });
});

describe('off-line zeros (hypothetical)', () => {
  it('reduces to the on-line wave at β = 1/2', () => {
    for (const x of [2.5, 17, 1e4]) {
      expect(zeroWaveAt(x, 0.5, 21.022)).toBeCloseTo(zeroWave(x, 21.022), 10);
      expect(offLineShift(x, 0.5, 21.022)).toBeCloseTo(0, 10);
    }
  });
  it('grows exactly like x^β at matching phase', () => {
    // x2 = x1·e^(2πn/γ) has the same cos/sin(γ log x), so the ratio is (x2/x1)^β exactly.
    const g = 14.134725141734693, beta = 0.9, x1 = 1e6;
    const x2 = x1 * Math.exp((2 * Math.PI * 40) / g);
    expect(zeroWaveAt(x2, beta, g) / zeroWaveAt(x1, beta, g)).toBeCloseTo((x2 / x1) ** beta, 6);
  });
});
