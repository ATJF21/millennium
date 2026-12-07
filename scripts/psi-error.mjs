// Precomputes the normalized prime-counting error E(x) = (ψ(x) − x)/√x on
// [10, 10^9] and writes src/data/psi-error.json. Run with: npm run data:psi
//
// For each of BINS log-spaced bins we store the exact min and max of E(x)
// (see psiErrorBins in src/lib/math/sieve.ts). A segmented sieve keeps
// memory small; it takes several seconds, so it runs at build time rather
// than in the browser.

import { writeFileSync } from 'node:fs';
import { psiErrorBins } from '../src/lib/math/sieve.ts';

const LIMIT = 1e9;
const BINS = 1200;
const t0 = performance.now();
const r = psiErrorBins(LIMIT, 10, BINS);
console.log(`sieved to ${LIMIT} in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
console.log(`π(10^9) = ${r.primeCount}, ψ(10^9) = ${r.psiAtLimit.toFixed(3)}`);
if (r.primeCount !== 50847534) throw new Error('π(10^9) should be 50,847,534');

const round = (v) => Math.round(v * 1e4) / 1e4;
writeFileSync(
  new URL('../src/data/psi-error.json', import.meta.url),
  JSON.stringify({
    description:
      'Exact min/max of (psi(x) - x)/sqrt(x) in log-spaced bins on [x0, x1], from scripts/psi-error.mjs.',
    x0: r.x0,
    x1: r.x1,
    bins: r.bins,
    min: Array.from(r.min, round),
    max: Array.from(r.max, round),
  }) + '\n',
);
console.log(`overall range: [${Math.min(...r.min).toFixed(3)}, ${Math.max(...r.max).toFixed(3)}]`);
