// Riemann–von Mangoldt explicit formula for Chebyshev's ψ(x):
//
//   ψ₀(x) = x − Σ_ρ x^ρ/ρ − log(2π) − ½ log(1 − x^(−2))      (x > 1)
//
// Pairing each zero ρ = ½ + iγ with its conjugate, the sum becomes a sum of
// real waves in log x:
//
//   x^ρ/ρ + x^ρ̄/ρ̄ = 2√x · (½ cos(γ log x) + γ sin(γ log x)) / (¼ + γ²)
//
// This assumes the zeros used are on the critical line, which is true for
// every zero ever computed (and for all zeros used here). The sum over zeros
// converges only conditionally; truncating it produces ringing near the
// jumps (a Gibbs-like effect) that shrinks as more zeros are added.

/** Smooth part: x − log 2π − ½ log(1 − 1/x²). */
export function psiMain(x: number): number {
  return x - Math.log(2 * Math.PI) - 0.5 * Math.log(1 - 1 / (x * x));
}

/** Contribution of the zero pair ½ ± iγ (to be SUBTRACTED from the main term). */
export function zeroWave(x: number, gamma: number): number {
  const L = Math.log(x);
  return (2 * Math.sqrt(x) * (0.5 * Math.cos(gamma * L) + gamma * Math.sin(gamma * L))) /
    (0.25 + gamma * gamma);
}

/**
 * Sample points on [x0, x1] dense enough to resolve waves up to frequency
 * gammaMax (period in x is 2πx/γ), but never denser than needed for pixels.
 */
export function sampleGrid(x0: number, x1: number, gammaMax: number, pxPerUnit: number): Float64Array {
  const pts: number[] = [];
  let x = x0;
  const minStep = 0.35 / pxPerUnit; // no point sampling finer than ~1/3 px
  while (x < x1) {
    pts.push(x);
    const waveStep = (2 * Math.PI * x) / (Math.max(gammaMax, 1) * 10);
    x += Math.max(minStep, Math.min(waveStep, 2 / pxPerUnit));
  }
  pts.push(x1);
  return Float64Array.from(pts);
}

/**
 * Wave from a zero pair β ± iγ with arbitrary real part β (for HYPOTHETICAL
 * off-line zeros — every computed zero has β = ½):
 *   x^ρ/ρ + x^ρ̄/ρ̄ = 2 x^β (β cos(γ log x) + γ sin(γ log x)) / (β² + γ²).
 * Equals zeroWave(x, γ) when β = ½.
 */
export function zeroWaveAt(x: number, beta: number, gamma: number): number {
  const L = Math.log(x);
  return (
    (2 * Math.pow(x, beta) * (beta * Math.cos(gamma * L) + gamma * Math.sin(gamma * L))) /
    (beta * beta + gamma * gamma)
  );
}

/**
 * Change in ψ(x) if the zero ½ + iγ were moved to β + iγ (keeping the
 * conjugate pair). The functional equation would also force a mirror zero at
 * 1 − β + iγ; its wave is smaller than √x and we leave it out (stated in the
 * captions).
 */
export function offLineShift(x: number, beta: number, gamma: number): number {
  return -(zeroWaveAt(x, beta, gamma) - zeroWave(x, gamma));
}

/** Schoenfeld (1976): if RH holds, |ψ(x) − x| < √x log²x / (8π) for x ≥ 73.2. */
export const schoenfeldBound = (x: number) => (Math.log(x) ** 2) / (8 * Math.PI);
