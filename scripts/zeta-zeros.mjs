// Computes the first nontrivial zeros of ζ(s) (their imaginary parts γ) and
// writes src/data/zeta-zeros.json. Run with: npm run data:zeros
//
// Uses the same ζ implementation as the site (src/lib/math/zeta.ts), scanning
// Hardy's Z(t) for sign changes and refining by bisection. Completeness is
// checked against the Riemann–von Mangoldt formula: at the end height T, the
// count must equal round(θ(T)/π + 1) (S(T) is tiny at the chosen T).
// Requires Node >= 22.18 (built-in TypeScript type stripping).

import { writeFileSync } from 'node:fs';
import { findZeros, smoothZeroCount } from '../src/lib/math/zeta.ts';

const COUNT = 1000;
const T_END = 1420; // just above the 1000th zero (≈ 1419.42)

const t0 = performance.now();
const zeros = findZeros(10, T_END, 0.01);
const ms = performance.now() - t0;

const expected = smoothZeroCount(T_END);
console.log(`found ${zeros.length} zeros below ${T_END} in ${(ms / 1000).toFixed(1)}s`);
console.log(`θ(T)/π + 1 = ${expected.toFixed(3)}`);
if (Math.abs(zeros.length - expected) > 0.75) {
  throw new Error('Zero count disagrees with Riemann–von Mangoldt: a zero pair was missed.');
}
if (zeros.length < COUNT) throw new Error(`only ${zeros.length} zeros`);

const out = zeros.slice(0, COUNT).map((g) => Number(g.toFixed(10)));
writeFileSync(
  new URL('../src/data/zeta-zeros.json', import.meta.url),
  JSON.stringify({
    description:
      'Imaginary parts of the first nontrivial zeros of the Riemann zeta function, computed by scripts/zeta-zeros.mjs.',
    count: out.length,
    gamma: out,
  }) + '\n',
);
console.log(`wrote ${out.length} zeros; first ${out[0]}, last ${out.at(-1)}`);
