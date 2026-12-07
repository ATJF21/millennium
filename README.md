# The Seven

Interactive, intuition-first explanations of the seven Clay Millennium Prize Problems.
Built with Astro + MDX, React islands, KaTeX and canvas. It deploys to
<https://atjf21.github.io/millennium/>.

> Work in progress. A full guide to adding scenes comes in the final phase. The short version is below.

## Develop

```bash
npm install
npm run dev        # http://localhost:4321/millennium/
npm test           # math library tests (zeta, primes, zeros)
npm run build
```

Node 22.18 or later is required. `scripts/` run TypeScript directly through Node's type stripping.

## Layout

| Path | What lives there |
| --- | --- |
| `src/content/chapters/*.mdx` | One chapter per problem. Frontmatter holds the structured reading list. |
| `src/data/problems.ts` | Titles, hooks and **status** of all seven problems (single source). |
| `src/scenes/core/` | `Scene` wrapper, controls, easing, canvas and plot helpers, theme. |
| `src/scenes/<chapter>/` | The interactive scenes for that chapter. |
| `src/lib/math/` | Pure, tested math: ζ(s), primes, explicit formula. |
| `src/data/zeta-zeros.json` | First 1000 zeta zeros, from `npm run data:zeros`. |
| `src/styles/tokens.css` | Design tokens. Canvas code reads them via `theme()`. |

## Adding a scene (short version)

```tsx
import { Scene } from '../core/Scene';
import { slider, toggle } from '../core/params';
import { Canvas2D } from '../core/Canvas2D';

const params = { k: slider('k', 0, 10, 3), grid: toggle('Grid', true) };

export function MyScene() {
  return (
    <Scene title="…" caption={<>…</>} footnote={<>Any approximation, stated.</>} params={params}>
      {({ params, width, height }) => (
        <Canvas2D width={width} height={height} label="Describe the picture" draw={(ctx) => { /* … */ }} />
      )}
    </Scene>
  );
}
```

Then, in the chapter's MDX:

```mdx
import { MyScene } from '~/scenes/<chapter>/MyScene.tsx';

<MyScene client:visible={{ rootMargin: '200px' }} />
```

`Scene` handles controls, easing (`params` are eased and `target` holds raw values), Reset,
pausing off-screen, and `prefers-reduced-motion`.

## Adding a challenge

Wrap a scene in `<Challenge>` inside a TSX file. MDX can't pass functions to islands, so you
compose the two in TSX:

```tsx
<Challenge chapter="riemann" id="my-challenge" title="…" goal={<>…</>} takeaway={<>…</>}>
  {(api) => (
    <Scene …>{(ctx) => { if (won(ctx.target)) api.win({ score }); return …; }}</Scene>
  )}
</Challenge>
```

`api.win()` is idempotent, Skip is always available, and progress lives in `localStorage`. Every
access is wrapped in try/catch, so the page works without storage. Add the id to
`src/data/challenges.ts` so the home tile can show "n/3 challenges".

## Precomputed data

- `npm run data:zeros` writes the first 1000 zeta zeros (`src/data/zeta-zeros.json`).
- `npm run data:psi` sieves the primes up to 10⁹ (about 3 s) and writes per-pixel min/max
  of (ψ(x) − x)/√x (`src/data/psi-error.json`). It asserts π(10⁹) = 50,847,534.
