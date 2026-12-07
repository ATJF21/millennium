import { useId } from 'react';
import { type SelectSpec, type SliderSpec, type ToggleSpec, fromPos, snap, toPos } from './params.ts';

const RES = 1000;

export function Slider({
  spec,
  value,
  onChange,
}: {
  spec: SliderSpec;
  value: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const f = spec.format ?? ((v: number) => String(+v.toFixed(2)));
  // Linear sliders with a step use native stepping (keyboard moves one
  // step); log sliders use a fine position grid.
  const native = !spec.log;
  return (
    <div className="ctl ctl-slider">
      <label htmlFor={id}>
        <span>{spec.label}</span>
        <output htmlFor={id}>{f(value)}</output>
      </label>
      {native ? (
        <input
          id={id}
          type="range"
          min={spec.min}
          max={spec.max}
          step={spec.step ?? (spec.max - spec.min) / RES}
          value={value}
          aria-valuetext={f(value)}
          onChange={(e) => onChange(snap(spec, Number(e.target.value)))}
        />
      ) : (
        <input
          id={id}
          type="range"
          min={0}
          max={RES}
          step={1}
          value={Math.round(toPos(spec, value) * RES)}
          aria-valuetext={f(value)}
          onChange={(e) => onChange(snap(spec, fromPos(spec, Number(e.target.value) / RES)))}
        />
      )}
    </div>
  );
}

export function Toggle({
  spec,
  value,
  onChange,
}: {
  spec: ToggleSpec;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="ctl ctl-toggle"
      aria-pressed={value}
      onClick={() => onChange(!value)}
    >
      <span className="switch" aria-hidden="true" />
      {spec.label}
    </button>
  );
}

export function Segmented({
  spec,
  value,
  onChange,
}: {
  spec: SelectSpec;
  value: string;
  onChange: (v: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="ctl ctl-seg">
      <legend>{spec.label}</legend>
      <div className="seg">
        {spec.options.map((o) => (
          <label key={o.value} className={o.value === value ? 'on' : ''}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
