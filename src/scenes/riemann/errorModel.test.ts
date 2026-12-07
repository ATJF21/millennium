import { describe, expect, it } from 'vitest';
import { offLineShift, schoenfeldBound } from '~/lib/math/explicit';
import { bandWithZero, binLeft, ERR, GAMMA, predictedEscapeLog10, SCHOENFELD_FROM } from './errorModel';

describe('normalized error model', () => {
  it('real data stays within ±1 and inside the RH envelope up to 1e9', () => {
    for (let b = 0; b < ERR.bins; b++) {
      expect(ERR.min[b]).toBeGreaterThan(-1);
      expect(ERR.max[b]).toBeLessThan(1);
      const x = binLeft(b);
      if (x >= SCHOENFELD_FROM) {
        const S = schoenfeldBound(x);
        expect(Math.max(-ERR.min[b], ERR.max[b])).toBeLessThan(S);
      }
    }
  });

  it('β = ½ leaves the data unchanged', () => {
    const band = bandWithZero(0.5, 0);
    expect(band.escapeBin).toBe(-1);
    expect(Array.from(band.max)).toEqual(ERR.max);
  });

  it('a far-off-line low zero escapes the envelope within the data range', () => {
    expect(bandWithZero(0.95, 0).escapeBin).toBeGreaterThanOrEqual(0);
  });

  it('the hypothetical band encloses data + shift at random points (up to sampling)', () => {
    const beta = 0.7;
    const idx = 3;
    const gamma = GAMMA[idx];
    const band = bandWithZero(beta, idx);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 4000; i++) {
      const b = Math.floor(rnd() * ERR.bins);
      const x = binLeft(b) * Math.pow(binLeft(b + 1) / binLeft(b), rnd());
      const d = offLineShift(x, beta, gamma) / Math.sqrt(x);
      // Sampling ≥10 points per cycle misses a peak by at most ~5% of the amplitude.
      const tol = 0.06 * ((2 * Math.pow(x, beta - 0.5)) / Math.hypot(beta, gamma) + 1) + 1e-9;
      expect(ERR.min[b] + d).toBeGreaterThanOrEqual(band.min[b] - tol);
      expect(ERR.max[b] + d).toBeLessThanOrEqual(band.max[b] + tol);
    }
  });

  it('predicted escape comes later for higher zeros and for β nearer ½', () => {
    expect(predictedEscapeLog10(0.75, 999)).toBeGreaterThan(predictedEscapeLog10(0.75, 0));
    expect(predictedEscapeLog10(0.6, 0)).toBeGreaterThan(predictedEscapeLog10(0.9, 0));
    expect(predictedEscapeLog10(0.5, 0)).toBe(Infinity);
  });
});
