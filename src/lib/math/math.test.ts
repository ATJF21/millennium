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
