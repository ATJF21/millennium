# Working notes

Decisions made without asking. Newest first within each pass.

## Iteration 2 — second round (2026-12-07)

- **"Listen to the zeros"** (`ZeroChord.tsx`). The oscillating part of (ψ(x) − x)/√x is a sum
  of pure waves in log x, so playing it with log x as time turns each zero into a pure tone.
  Time is rescaled so zero #1 sounds at 110 Hz; loudness is 2/|ρ|; phases are not reproduced.
  All of this is stated in the footnote. Sound only plays after a click, and the master gain
  is capped at 0.22.
- **Glossary terms** (`<Term def="…">`). These are hover/focus tooltips for harmonic series,
  complex-differentiable, prime power, Big-O and meromorphic. Hidden tips use `display:none`
  so they never widen the page on mobile.
- **Chapter-complete toast.** It appears only at the moment the last challenge is solved,
  not on page load.

## Iteration 1 — fun, clarity, coverage, cool (2026-12-07)

- **Home emblems.** Each tile has a small live canvas (`src/scripts/glyphs.ts`, vanilla,
  no React). Where cheap, they're drawn from the real object: the Riemann one uses the
  explicit formula with real zeros, BSD uses real chord-and-tangent addition on
  y² = x³ − x + 1, and the P vs NP tour uses only edges of the drawn graph. They pause
  off-screen and draw one still frame under reduced motion.
- **Sticky chapter bar.** Shows the title, the current section and the challenge count, with
  a gradient reading-progress line. It's `aria-hidden` because it duplicates the TOC and
  headings.
- **Win burst.** A 1.4 s canvas spark burst plus a teal glow on the card when a challenge is
  won. Skipped under reduced motion.
- **Scroll reveals.** CSS-only (`animation-timeline: view()`), so browsers without support
  just show the scenes. Only islands animate, not prose (moving text hurts reading).
- **Prerequisite map.** `/prerequisites/`, a layered graph laid out at build time (longest-path
  depth, one barycenter pass). Concept links go to Wikipedia as a neutral first stop. The list
  below the graph is the accessible version.
- **Trailing slashes.** `url()` now emits `riemann/` etc. The dev server 404'd on
  `/prerequisites` without a slash, and Pages would redirect anyway.
- **Callout centering bug** (pre-existing): the callout's own `margin: … 0` overrode the
  prose column's auto margins. Fixed.

## Pass 1 — Riemann critique fixes + gamification (2026-12-07)

- **"Break the primes" became "Hide a zero".** The brief asked for a challenge that is
  impossible by design: keep the normalized error inside its band up to 10⁶ with one zero
  moved off the line. That is false: zero #1 at β = 0.7 stays inside the Schoenfeld envelope
  to 10⁶ (and higher zeros stay hidden to 10⁹). The honest version asks the reader to hide a
  zero at β ≥ 0.75 up to 10⁹. It's winnable, and the takeaway computes where the zero *would*
  break out (e.g. ~10¹⁴), which is the real lesson: no finite computation can prove RH.
- **Envelope constant.** Schoenfeld (1976), assuming RH: |ψ(x) − x| < √x·log²x/(8π) for
  x ≥ 73.2. Drawn only from 73.2 on.
- **Mirror zero omitted.** A real off-line zero at β + iγ forces one at 1 − β + iγ. Its wave is
  smaller (x^(1−β) < √x), so we leave it out and say so in the captions/footnotes.
- **Hypothetical bands are conservative.** Per pixel: min(data) + min(shift),
  max(data) + max(shift), with the shift sampled ≥10×/cycle. This encloses the true band
  (tested).
- **Error data range.** Precomputed to 10⁹ (brief asked for ≥10⁶). The sieve takes ~3 s at
  build-data time; the JSON is 18 KB. Committed, not regenerated in CI.
- **Prime sniper fairness.** k zeros blur each jump over ≈ 2πx/γ_k. Primes are limited to
  23..200 with no other prime power within 3. Up to 1000 zeros are allowed, default 60. A
  test checks that the steepest point lies within 0.4 of p with 200 zeros.
- **Hero above the fold.** The "A picture first" h2 is visually hidden (it stays for screen
  readers and the TOC). The hero stage is capped at `100svh − 380px`, and the TOC is
  collapsed into a `<details>`.
- **Badge.** "Active" → "Open · Clay: Active". The Clay note moved into "Why it's hard" via
  `<StatusNote slug>`.
- **No new dependencies.** `vitest.config.ts` only mirrors the `~` alias.

## Ideas not yet done

- Loading shimmer for scene stages before hydration (they're blank for ~1 s on first scroll).
- Zero hunter: a "sonar" ping sound would be fun, but sound needs care (autoplay policy and
  accessibility); skipped.
