// Fairness check for the Prime sniper challenge: with enough zeros, the
// steepest point of the explicit-formula curve sits on the prime.
import { describe, expect, it } from 'vitest';
import zeros from '~/data/zeta-zeros.json';
import { psiMain, zeroWave } from './explicit';
import { primesUpTo, psiSteps } from './primes';

const G: number[] = zeros.gamma;
const JUMPS = psiSteps(220).x;

describe('prime sniper is winnable', () => {
  it('200 zeros put the steepest point within 0.4 of every isolated prime in 23..200', () => {
    const f = (x: number) => {
      let v = psiMain(x);
      for (let q = 0; q < 200; q++) v -= zeroWave(x, G[q]);
      return v;
    };
    for (const p of primesUpTo(200).filter((p) => p >= 23)) {
      // The game never offers a prime with another prime power within 3.
      if (JUMPS.some((j) => j !== p && Math.abs(j - p) < 3)) continue;
      let best = -Infinity;
      let bx = 0;
      for (let x = p - 1.4; x <= p + 1.4; x += 0.02) {
        const s = f(x + 0.01) - f(x - 0.01);
        if (s > best) [best, bx] = [s, x];
      }
      // The hit tolerance is ±0.5; twin primes (e.g. 149/151) pull the peak slightly.
      expect(Math.abs(bx - p), `p = ${p}`).toBeLessThan(0.4);
    }
  });
});
