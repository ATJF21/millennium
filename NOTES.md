# Working notes

Decisions made without asking. Newest first within each pass.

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
