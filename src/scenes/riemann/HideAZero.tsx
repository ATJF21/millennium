// Challenge: move a zero well off the line (β ≥ 0.75) and keep the prime
// error inside the RH envelope up to 10^9. It is possible — by choosing a
// high zero, whose wave is small — and that is the lesson: finite checks
// cannot rule out an off-line zero. (Everything off-line is hypothetical.)

import { useCallback } from 'react';
import { Challenge, type ChallengeApi } from '../core/Challenge';
import { Scene, type SceneCtx } from '../core/Scene';
import { type Band, GAMMA, predictedEscapeLog10 } from './errorModel';
import { ErrorView, errorParams } from './ErrorScene';

const BETA_GOAL = 0.75;

export function HideAZero() {
  return (
    <Challenge
      chapter="riemann"
      id="hide-a-zero"
      title="Hide a zero"
      goal={
        <>
          Move a zero to β ≥ {BETA_GOAL} — far off the line — and keep the rose band inside the
          dashed envelope all the way to x = 10⁹.
        </>
      }
      takeaway={<>A zero can hide off the line beyond any range we can check.</>}
    >
      {(api) => (
        <Scene
          params={errorParams}
          aspect={16 / 9}
          mobileAspect={4 / 4.2}
          caption={<>Hint: zeros higher up (larger γ) make smaller waves.</>}
          footnote={
            <>
              Same real data as above. The moved zero is hypothetical; its effect is drawn
              conservatively (it can only look worse than it would be).
            </>
          }
        >
          {(ctx) => <Inner ctx={ctx} api={api} />}
        </Scene>
      )}
    </Challenge>
  );
}

function Inner({ ctx, api }: { ctx: SceneCtx<typeof errorParams>; api: ChallengeApi }) {
  const { win } = api;
  const onBand = useCallback(
    (band: Band, beta: number, idx: number) => {
      if (beta < BETA_GOAL || band.escapeBin >= 0) return;
      const l = predictedEscapeLog10(beta, idx);
      win({
        takeaway: (
          <>
            Zero #{idx + 1} (γ ≈ {GAMMA[idx].toFixed(1)}) at β = {beta.toFixed(2)} stays hidden up to
            10⁹. But its wave grows like x<sup>{(beta - 0.5).toFixed(2)}</sup> while the envelope only
            grows like log²x, so it would break out near x ≈ 10
            <sup>{Number.isFinite(l) ? Math.ceil(l) : '1000+'}</sup>. That is why no finite
            computation can prove RH.
          </>
        ),
      });
    },
    [win],
  );
  return <ErrorView ctx={ctx} onBand={onBand} />;
}
