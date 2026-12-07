// The seven problems and their status. Status follows the Clay Mathematics
// Institute's own grouping at https://www.claymath.org/millennium-problems/
// (checked 2026-12-06): "Solved", "Active", "Unsolved".

export type Status = 'solved' | 'active' | 'unsolved';

export interface Problem {
  slug: string;
  title: string;
  hook: string;
  status: Status;
  /** One-line context shown under the badge on the chapter page. */
  statusNote: string;
}

export const STATUS_CHECKED = '2026-12-06';

export const STATUS_LABEL: Record<Status, string> = {
  solved: 'Solved',
  active: 'Open · Clay: Active',
  unsolved: 'Unsolved',
};

export const problems: Problem[] = [
  {
    slug: 'riemann',
    title: 'The Riemann Hypothesis',
    hook: 'The primes look random. A single line in the complex plane may explain exactly how random.',
    status: 'active',
    statusNote:
      'Clay lists this problem as “Active” rather than “Unsolved”; its problem page gives no reason. No proof has been accepted.',
  },
  {
    slug: 'p-vs-np',
    title: 'P vs NP',
    hook: 'If checking an answer is easy, is finding it easy too?',
    status: 'unsolved',
    statusNote: 'Open.',
  },
  {
    slug: 'poincare',
    title: 'The Poincaré Conjecture',
    hook: 'Can every loop on a shape be shrunk to a point? Then the shape is a sphere. Proved in 2003.',
    status: 'solved',
    statusNote: 'Proved by Grigori Perelman (2002–03), who declined the prize.',
  },
  {
    slug: 'navier-stokes',
    title: 'Navier–Stokes',
    hook: 'Can a smooth flow of water, left to itself, tear itself apart in finite time?',
    status: 'active',
    statusNote:
      'Clay lists this problem as “Active”. Claimed resolutions from 2026 are under review; none has been accepted.',
  },
  {
    slug: 'yang-mills',
    title: 'Yang–Mills and the Mass Gap',
    hook: 'Physics predicts the strong force has a minimum energy. Mathematics cannot yet even define the theory.',
    status: 'unsolved',
    statusNote: 'Open.',
  },
  {
    slug: 'bsd',
    title: 'Birch and Swinnerton-Dyer',
    hook: 'Count solutions of one cubic equation modulo every prime, and the count seems to know about infinitely many rational solutions.',
    status: 'unsolved',
    statusNote: 'Open.',
  },
  {
    slug: 'hodge',
    title: 'The Hodge Conjecture',
    hook: 'Which holes in a complex shape can be traced out by equations?',
    status: 'unsolved',
    statusNote: 'Open.',
  },
];

export const problemBySlug = (slug: string) => problems.find((p) => p.slug === slug);
