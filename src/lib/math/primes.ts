// Prime-counting machinery: sieve, π(x), ψ(x), li(x), Riemann's R(x).

import { zetaReal } from './zeta.ts';

/** Sieve of Eratosthenes: isComposite[n] === 0 iff n is prime (n >= 2). */
export function sieve(n: number): Uint8Array {
  const comp = new Uint8Array(n + 1);
  comp[0] = 1;
  if (n >= 1) comp[1] = 1;
  for (let i = 2; i * i <= n; i++) {
    if (!comp[i]) for (let j = i * i; j <= n; j += i) comp[j] = 1;
  }
  return comp;
}

/** List of primes up to n. */
export function primesUpTo(n: number): number[] {
  const comp = sieve(n);
  const out: number[] = [];
  for (let i = 2; i <= n; i++) if (!comp[i]) out.push(i);
  return out;
}

/** Cumulative prime counts: pi[k] = π(k) for 0 <= k <= n. */
export function primePiTable(n: number): Uint32Array {
  const comp = sieve(n);
  const pi = new Uint32Array(n + 1);
  let count = 0;
  for (let i = 0; i <= n; i++) {
    if (i >= 2 && !comp[i]) count++;
    pi[i] = count;
  }
  return pi;
}

/**
 * Chebyshev ψ jump points up to n: every prime power p^k ≤ n contributes log p.
 * Returns sorted [x, ψ(x)] pairs at each jump.
 */
export function psiSteps(n: number): { x: number[]; psi: number[] } {
  const primes = primesUpTo(n);
  const jumps: [number, number][] = [];
  for (const p of primes) {
    const lp = Math.log(p);
    for (let q = p; q <= n; q *= p) jumps.push([q, lp]);
  }
  jumps.sort((a, b) => a[0] - b[0]);
  const x: number[] = [];
  const psi: number[] = [];
  let acc = 0;
  for (const [q, lp] of jumps) {
    acc += lp;
    x.push(q);
    psi.push(acc);
  }
  return { x, psi };
}

const EULER_GAMMA = 0.5772156649015329;

/** Logarithmic integral li(x) (principal value), x > 1. Ramanujan's series. */
export function li(x: number): number {
  const L = Math.log(x);
  let sum = 0;
  let inner = 0;
  let term = 1; // L^n / (n! 2^{n-1}) built iteratively
  for (let n = 1; n < 200; n++) {
    term *= L / n;
    if (n > 1) term /= 2;
    if ((n - 1) % 2 === 0) inner += 1 / n; // adds 1/(2k+1) for k = (n-1)/2
    const t = (n % 2 === 1 ? 1 : -1) * term * inner;
    sum += t;
    if (Math.abs(t) < 1e-17 * Math.abs(sum) && n > 2 * L) break;
  }
  return EULER_GAMMA + Math.log(L) + Math.sqrt(x) * sum;
}

/** Offset logarithmic integral Li(x) = li(x) − li(2). */
const LI2 = 1.0451637801174927;
export function Li(x: number): number {
  return li(x) - LI2;
}

/** Riemann's R(x) = 1 + Σ (log x)^k / (k · k! · ζ(k+1))  (Gram series). */
export function riemannR(x: number): number {
  const L = Math.log(x);
  let sum = 1;
  let p = 1; // L^k / k!
  for (let k = 1; k < 300; k++) {
    p *= L / k;
    const t = p / (k * zetaReal(k + 1));
    sum += t;
    if (t < 1e-17 * sum && k > L) break;
  }
  return sum;
}
