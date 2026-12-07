// Background ideas each problem builds on, and how those ideas build on each
// other. Used by the prerequisite map (src/pages/prerequisites.astro).
// Links go to the corresponding Wikipedia article, as a neutral first stop.

export interface Concept {
  id: string;
  name: string;
  blurb: string;
  needs: string[];
  wiki: string;
}

const W = (t: string) => `https://en.wikipedia.org/wiki/${t}`;

export const CONCEPTS: Concept[] = [
  { id: 'calculus', name: 'Calculus', blurb: 'Rates of change and areas.', needs: [], wiki: W('Calculus') },
  { id: 'complex-numbers', name: 'Complex numbers', blurb: 'Numbers a + bi; multiplying rotates.', needs: [], wiki: W('Complex_number') },
  { id: 'primes', name: 'Prime numbers', blurb: 'The atoms of multiplication.', needs: [], wiki: W('Prime_number') },
  { id: 'logic', name: 'Boolean logic', blurb: 'True/false formulas and satisfying them.', needs: [], wiki: W('Boolean_satisfiability_problem') },
  { id: 'linear-algebra', name: 'Linear algebra', blurb: 'Vectors, matrices, eigenvalues.', needs: [], wiki: W('Linear_algebra') },
  { id: 'topology', name: 'Topology', blurb: 'Shape up to stretching, without tearing.', needs: [], wiki: W('Topology') },

  { id: 'series', name: 'Infinite series', blurb: 'When adding forever gives a number.', needs: ['calculus'], wiki: W('Series_(mathematics)') },
  { id: 'vector-calculus', name: 'Vector calculus', blurb: 'Divergence, curl, flux.', needs: ['calculus', 'linear-algebra'], wiki: W('Vector_calculus') },
  { id: 'modular-arithmetic', name: 'Modular arithmetic', blurb: 'Clock arithmetic mod p.', needs: ['primes'], wiki: W('Modular_arithmetic') },
  { id: 'algorithms', name: 'Running time', blurb: 'How cost grows with input size.', needs: ['logic'], wiki: W('Time_complexity') },
  { id: 'group-theory', name: 'Lie groups', blurb: 'Continuous symmetries.', needs: ['linear-algebra'], wiki: W('Lie_group') },
  { id: 'manifolds', name: 'Manifolds', blurb: 'Spaces that look flat up close.', needs: ['topology', 'calculus'], wiki: W('Manifold') },
  { id: 'algebraic-geometry', name: 'Algebraic geometry', blurb: 'Shapes cut out by polynomial equations.', needs: ['complex-numbers'], wiki: W('Algebraic_geometry') },

  { id: 'analytic-continuation', name: 'Analytic continuation', blurb: 'The one smooth way to extend a function.', needs: ['complex-numbers', 'series'], wiki: W('Analytic_continuation') },
  { id: 'pde', name: 'Partial differential equations', blurb: 'Laws of change in space and time.', needs: ['vector-calculus'], wiki: W('Partial_differential_equation') },
  { id: 'elliptic-curves', name: 'Elliptic curves', blurb: 'y² = x³ + ax + b, with a group law.', needs: ['modular-arithmetic', 'complex-numbers'], wiki: W('Elliptic_curve') },
  { id: 'cohomology', name: 'Cohomology', blurb: 'Counting holes with linear algebra.', needs: ['manifolds', 'linear-algebra'], wiki: W('Cohomology') },

  { id: 'qft', name: 'Quantum field theory', blurb: 'Fields whose ripples are particles.', needs: ['pde', 'group-theory'], wiki: W('Quantum_field_theory') },
];

export const PROBLEM_NEEDS: Record<string, string[]> = {
  riemann: ['primes', 'analytic-continuation', 'series'],
  'p-vs-np': ['algorithms', 'logic'],
  poincare: ['manifolds', 'topology'],
  'navier-stokes': ['pde', 'vector-calculus'],
  'yang-mills': ['qft', 'group-theory', 'pde'],
  bsd: ['elliptic-curves', 'series', 'analytic-continuation'],
  hodge: ['algebraic-geometry', 'cohomology', 'manifolds'],
};

/** All concepts a problem (or concept) depends on, transitively. */
export function ancestors(ids: string[]): Set<string> {
  const byId = new Map(CONCEPTS.map((c) => [c.id, c]));
  const out = new Set<string>();
  const stack = [...ids];
  while (stack.length) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    stack.push(...(byId.get(id)?.needs ?? []));
  }
  return out;
}

/** Longest-path depth of each concept (0 = no prerequisites). */
export function depths(): Map<string, number> {
  const byId = new Map(CONCEPTS.map((c) => [c.id, c]));
  const memo = new Map<string, number>();
  const d = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!;
    const c = byId.get(id)!;
    const v = c.needs.length ? 1 + Math.max(...c.needs.map(d)) : 0;
    memo.set(id, v);
    return v;
  };
  for (const c of CONCEPTS) d(c.id);
  return memo;
}
