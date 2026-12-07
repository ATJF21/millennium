// The reusable wrapper every interactive scene lives in.
//
//   <Scene title caption params={{ x: slider(...) }}>
//     {(ctx) => <MyCanvas {...ctx} />}
//   </Scene>
//
// It provides: a stage with a fixed aspect ratio (no layout shift while the
// island hydrates), controls generated from the param specs, critically
// damped easing of numeric params, Play/Pause, a Reset that eases back to
// defaults, pausing while off-screen, and prefers-reduced-motion support
// (no autoplay; values change instantly).

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Segmented, Slider, Toggle } from './Controls.tsx';
import { useActive, useElementSize, useFrame, useReducedMotion, stepSpring } from './hooks.ts';
import {
  type ParamSpecs,
  type ParamValues,
  type SliderSpec,
  defaultsOf,
  fromPos,
  toPos,
} from './params.ts';
import './scene.css';

export interface SceneCtx<P extends ParamSpecs> {
  /** Eased values: use these for drawing. */
  params: ParamValues<P>;
  /** Raw target values (what the controls show). */
  target: ParamValues<P>;
  set: <K extends keyof P>(key: K, value: ParamValues<P>[K]) => void;
  width: number;
  height: number;
  reduced: boolean;
  /** On screen and tab visible: run animation loops only when true. */
  active: boolean;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  /** Increments on every Reset, so scenes can reset internal state. */
  resetCount: number;
  /** True while any eased param is still moving. */
  settling: boolean;
}

export interface SceneAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface Props<P extends ParamSpecs> {
  title?: string;
  caption: ReactNode;
  /** Small-print note: approximations, data sources. */
  footnote?: ReactNode;
  params: P;
  /** width / height of the stage. */
  aspect?: number;
  /** Narrow screens: use this aspect instead (taller stage). */
  mobileAspect?: number;
  playable?: boolean;
  autoplay?: boolean;
  actions?: (ctx: SceneCtx<P>) => SceneAction[];
  /** Readout shown under the stage (live numbers). */
  readout?: (ctx: SceneCtx<P>) => ReactNode;
  variant?: 'default' | 'hero';
  children: (ctx: SceneCtx<P>) => ReactNode;
}

export function Scene<P extends ParamSpecs>(props: Props<P>) {
  const {
    title,
    caption,
    footnote,
    params: specs,
    aspect = 16 / 9,
    mobileAspect,
    playable,
    autoplay,
    actions,
    readout,
    variant = 'default',
    children,
  } = props;

  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const active = useActive(rootRef);
  const { width, height } = useElementSize(stageRef);

  const defaults = useMemo(() => defaultsOf(specs), [specs]);
  const [target, setTarget] = useState<ParamValues<P>>(defaults);
  const [eased, setEased] = useState<ParamValues<P>>(defaults);
  const [playing, setPlaying] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [hasAutoplayed, setHasAutoplayed] = useState(false);

  // Spring state per slider, in normalized slider-position space so log
  // sliders ease evenly.
  const spring = useRef<Record<string, { x: number; v: number }>>({});
  const sliderKeys = useMemo(
    () =>
      Object.keys(specs).filter(
        (k) => specs[k].kind === 'slider' && (specs[k] as SliderSpec).ease !== false,
      ),
    [specs],
  );

  for (const k of sliderKeys) {
    spring.current[k] ??= { x: toPos(specs[k] as SliderSpec, defaults[k] as number), v: 0 };
  }
  const settling = sliderKeys.some((k) => {
    const s = spring.current[k];
    const tp = toPos(specs[k] as SliderSpec, target[k] as number);
    return Math.abs(s.x - tp) > 1e-4 || Math.abs(s.v) > 1e-3;
  });

  useFrame(
    (dt) => {
      const next: Record<string, unknown> = { ...target };
      for (const k of sliderKeys) {
        const spec = specs[k] as SliderSpec;
        const tp = toPos(spec, target[k] as number);
        const s = (spring.current[k] ??= { x: tp, v: 0 });
        [s.x, s.v] = stepSpring(s.x, s.v, tp, dt);
        if (Math.abs(s.x - tp) < 1e-4 && Math.abs(s.v) < 1e-3) {
          s.x = tp;
          s.v = 0;
        }
        next[k] = s.x === tp ? target[k] : fromPos(spec, s.x);
      }
      setEased(next as ParamValues<P>);
    },
    active && !reduced && settling,
  );

  // Non-eased params, reduced motion, or off-screen: follow target exactly.
  useEffect(() => {
    if (reduced || !active) {
      for (const k of sliderKeys) {
        spring.current[k] = { x: toPos(specs[k] as SliderSpec, target[k] as number), v: 0 };
      }
      setEased(target);
      return;
    }
    setEased((e) => {
      const next: Record<string, unknown> = { ...e };
      for (const k in specs) if (!sliderKeys.includes(k)) next[k] = target[k];
      return next as ParamValues<P>;
    });
  }, [target, reduced, active, sliderKeys, specs]);

  const set = useCallback(<K extends keyof P>(key: K, value: ParamValues<P>[K]) => {
    setTarget((t) => (t[key] === value ? t : { ...t, [key]: value }));
  }, []);

  useEffect(() => {
    if (autoplay && playable && active && !reduced && !hasAutoplayed) {
      setPlaying(true);
      setHasAutoplayed(true);
    }
  }, [autoplay, playable, active, reduced, hasAutoplayed]);

  const reset = () => {
    setPlaying(false);
    setTarget(defaults);
    setResetCount((n) => n + 1);
  };

  const ctx: SceneCtx<P> = {
    params: eased,
    target,
    set,
    width,
    height,
    reduced,
    active,
    playing,
    setPlaying,
    resetCount,
    settling,
  };

  const extra = actions?.(ctx) ?? [];
  const ratio = mobileAspect && width > 0 && width < 640 ? mobileAspect : aspect;

  return (
    <figure ref={rootRef} className={`scene scene-${variant}`}>
      {title && <h4 className="scene-title">{title}</h4>}
      <div
        ref={stageRef}
        className="scene-stage"
        style={{ aspectRatio: String(ratio) }}
      >
        {width > 0 && height > 0 ? children(ctx) : null}
      </div>
      {readout && <div className="scene-readout">{readout(ctx)}</div>}
      <div className="scene-controls">
        <div className="scene-params">
          {Object.entries(specs).map(([k, spec]) => {
            if (spec.kind === 'slider' && spec.hidden) return null;
            if (spec.kind === 'slider')
              return (
                <Slider
                  key={k}
                  spec={spec}
                  value={target[k] as number}
                  onChange={(v) => set(k, v as never)}
                />
              );
            if (spec.kind === 'toggle')
              return (
                <Toggle
                  key={k}
                  spec={spec}
                  value={target[k] as boolean}
                  onChange={(v) => set(k, v as never)}
                />
              );
            return (
              <Segmented
                key={k}
                spec={spec}
                value={target[k] as string}
                onChange={(v) => set(k, v as never)}
              />
            );
          })}
        </div>
        <div className="scene-buttons">
          {playable && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPlaying(!playing)}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
          )}
          {extra.map((a) => (
            <button
              key={a.label}
              type="button"
              className="btn"
              onClick={a.onClick}
              disabled={a.disabled}
            >
              {a.label}
            </button>
          ))}
          <button type="button" className="btn btn-ghost" onClick={reset}>
            <ResetIcon />
            <span>Reset</span>
          </button>
        </div>
      </div>
      <figcaption className="scene-caption">
        <div>{caption}</div>
        {footnote && <p className="scene-footnote">{footnote}</p>}
      </figcaption>
    </figure>
  );
}

const PlayIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" />
  </svg>
);
const ResetIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path
      d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
