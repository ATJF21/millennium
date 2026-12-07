// Declarative scene parameters. A scene lists its params as data; the Scene
// wrapper renders the controls, owns the state, eases numeric values, and
// restores defaults on Reset.

export interface SliderSpec {
  kind: 'slider';
  label: string;
  min: number;
  max: number;
  default: number;
  /** Snap target values to this step (eased values may still be fractional). */
  step?: number;
  /** Log-scaled slider (min must be > 0). */
  log?: boolean;
  format?: (v: number) => string;
  /** Set false to skip easing (value jumps exactly to target). */
  ease?: boolean;
  /** Eased and reset like any param, but no control is rendered. */
  hidden?: boolean;
}
export interface ToggleSpec {
  kind: 'toggle';
  label: string;
  default: boolean;
}
export interface SelectSpec<T extends string = string> {
  kind: 'select';
  label: string;
  options: readonly { value: T; label: string }[];
  default: T;
}
export type ParamSpec = SliderSpec | ToggleSpec | SelectSpec;
export type ParamSpecs = Record<string, ParamSpec>;

export type ParamValues<P extends ParamSpecs> = {
  [K in keyof P]: P[K] extends SliderSpec
    ? number
    : P[K] extends ToggleSpec
      ? boolean
      : P[K] extends SelectSpec<infer T>
        ? T
        : never;
};

export const slider = (
  label: string,
  min: number,
  max: number,
  def: number,
  opts: Partial<Omit<SliderSpec, 'kind' | 'label' | 'min' | 'max' | 'default'>> = {},
): SliderSpec => ({ kind: 'slider', label, min, max, default: def, ...opts });

export const toggle = (label: string, def: boolean): ToggleSpec => ({
  kind: 'toggle',
  label,
  default: def,
});

export const select = <T extends string>(
  label: string,
  options: readonly { value: T; label: string }[],
  def: T,
): SelectSpec<T> => ({ kind: 'select', label, options, default: def });

export function defaultsOf<P extends ParamSpecs>(specs: P): ParamValues<P> {
  const out: Record<string, unknown> = {};
  for (const k in specs) out[k] = specs[k].default;
  return out as ParamValues<P>;
}

/** Slider value → position in [0, 1]. */
export function toPos(s: SliderSpec, v: number): number {
  if (s.log) return Math.log(v / s.min) / Math.log(s.max / s.min);
  return (v - s.min) / (s.max - s.min);
}
/** Position in [0, 1] → slider value. */
export function fromPos(s: SliderSpec, p: number): number {
  if (s.log) return s.min * Math.pow(s.max / s.min, p);
  return s.min + p * (s.max - s.min);
}
export function snap(s: SliderSpec, v: number): number {
  const c = Math.min(s.max, Math.max(s.min, v));
  return s.step ? Math.round(c / s.step) * s.step : c;
}
