// Shared model for the normalized-error scenes: real data for
// E(x) = (ψ(x) − x)/√x up to 10^9 (precomputed exactly, see
// scripts/psi-error.mjs), the RH envelope, and the effect of moving one zero
// off the critical line (HYPOTHETICAL).

import zerosData from '~/data/zeta-zeros.json';
import errData from '~/data/psi-error.json';
import { offLineShift, schoenfeldBound } from '~/lib/math/explicit';

export const GAMMA: number[] = zerosData.gamma;
export const ERR = errData as { x0: number; x1: number; bins: number; min: number[]; max: number[] };
export const SCHOENFELD_FROM = 73.2;

const L0 = Math.log(ERR.x0);
const DL = (Math.log(ERR.x1) - L0) / ERR.bins;
export const binLeft = (b: number) => Math.exp(L0 + b * DL);

export interface Band {
  min: Float64Array;
  max: Float64Array;
  /** First bin (x ≥ 73.2) where the band leaves the RH envelope, or −1. */
  escapeBin: number;
}

/**
 * Band of E(x) with zero #(idx+1) moved to real part β. In each bin we add the
 * min/max of the shift (sampled densely enough to resolve its oscillation)
 * to the exact data min/max. min(E)+min(shift) ≤ min(E+shift), so this encloses
 * the true hypothetical band (conservative), up to the sampling of the shift.
 */
export function bandWithZero(beta: number, idx: number): Band {
  const n = ERR.bins;
  const min = Float64Array.from(ERR.min);
  const max = Float64Array.from(ERR.max);
  const gamma = GAMMA[idx];
  const moved = beta > 0.5005;
  let escapeBin = -1;
  for (let b = 0; b < n; b++) {
    if (moved) {
      const cycles = (DL * gamma) / (2 * Math.PI);
      const m = Math.min(96, Math.max(6, Math.ceil(cycles * 10)));
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0; j <= m; j++) {
        const x = Math.exp(L0 + (b + j / m) * DL);
        const d = offLineShift(x, beta, gamma) / Math.sqrt(x);
        if (d < lo) lo = d;
        if (d > hi) hi = d;
      }
      min[b] += lo;
      max[b] += hi;
    }
    if (escapeBin < 0 && binLeft(b) >= SCHOENFELD_FROM) {
      const S = schoenfeldBound(binLeft(b)); // tightest bound within the bin
      if (max[b] > S || min[b] < -S) escapeBin = b;
    }
  }
  return { min, max, escapeBin };
}

/**
 * Beyond the data: the hypothetical wave's normalized amplitude is
 * 2·x^(β−½)/|ρ|, while the RH envelope is log²x/(8π). Return log10 of the
 * first x where amplitude − 1 (allowing |E| ≈ 1 of real fluctuation) exceeds
 * the envelope, or Infinity if not before 10^1000.
 */
export function predictedEscapeLog10(beta: number, idx: number): number {
  if (beta <= 0.5005) return Infinity;
  const gamma = GAMMA[idx];
  const absRho = Math.hypot(beta, gamma);
  for (let l = 1; l <= 1000; l += 0.01) {
    const lnx = l * Math.LN10;
    const amp = (2 * Math.exp((beta - 0.5) * lnx)) / absRho;
    if (amp - 1 > (lnx * lnx) / (8 * Math.PI)) return l;
  }
  return Infinity;
}
