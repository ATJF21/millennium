// "Listen to the zeros": the oscillating part of the normalized error
//   E(x) = (ψ(x) − x)/√x ≈ −Σ_ρ 2(½ cos(γ log x) + γ sin(γ log x)) / (¼ + γ²)
// is a sum of pure waves in log x. Playing it with log x as time turns each
// zero into one pure tone. We rescale time so zero #1 sounds at 110 Hz;
// zero #n then sounds at 110·γ_n/γ_1 Hz with loudness ∝ 2/|ρ|.
// SONIFICATION: the pitch mapping is a choice of time unit; phases are not
// reproduced (Web Audio oscillators start in phase).

import { useEffect, useRef, useState } from 'react';
import zerosData from '~/data/zeta-zeros.json';
import { Canvas2D } from '../core/Canvas2D';
import { slider } from '../core/params';
import { linear, logScale } from '../core/plot';
import { Scene, type SceneCtx } from '../core/Scene';
import { alpha, theme } from '../core/theme';

const GAMMA: number[] = zerosData.gamma;
const BASE_HZ = 110;
const freq = (g: number) => (BASE_HZ * g) / GAMMA[0];
const amp = (g: number) => 2 / Math.hypot(0.5, g);

const params = {
  zeros: slider('Zeros in the chord', 1, 40, 12, { step: 1, ease: false }),
};
type P = typeof params;

class Chord {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  oscs: OscillatorNode[] = [];
  play(k: number, onEnd: () => void) {
    this.stop();
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx ??= new AC();
    const ac = this.ctx;
    void ac.resume();
    const master = ac.createGain();
    const total = GAMMA.slice(0, k).reduce((s, g) => s + amp(g), 0);
    const level = 0.22 / Math.max(total, amp(GAMMA[0]));
    const t = ac.currentTime;
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(level, t + 0.08);
    master.gain.setValueAtTime(level, t + 3.2);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    master.connect(ac.destination);
    this.master = master;
    this.oscs = GAMMA.slice(0, k).map((g) => {
      const o = ac.createOscillator();
      const gn = ac.createGain();
      o.type = 'sine';
      o.frequency.value = freq(g);
      gn.gain.value = amp(g);
      o.connect(gn).connect(master);
      o.start(t);
      o.stop(t + 4.6);
      return o;
    });
    this.oscs[0].onended = onEnd;
  }
  stop() {
    for (const o of this.oscs) {
      try {
        o.onended = null;
        o.stop();
      } catch {
        /* already stopped */
      }
    }
    this.oscs = [];
    this.master?.disconnect();
    this.master = null;
  }
}

export function ZeroChord() {
  const chord = useRef(new Chord());
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => chord.current.stop(), []);
  return (
    <Scene
      title="Listen to the zeros"
      params={params}
      aspect={16 / 6.5}
      mobileAspect={4 / 3.6}
      caption={
        <>
          Play the oscillating part of the error with log x as time, and each zero becomes one pure
          tone. Top: the summed wave over x from 10 to 10⁶; bottom: one bar per zero, its pitch and
          loudness.
        </>
      }
      footnote={
        <>
          Sonification: time is rescaled so zero #1 sounds at {BASE_HZ} Hz, and zero #n at{' '}
          {BASE_HZ}·γₙ/γ₁ Hz with loudness 2/|ρ|. Phases are not reproduced. Real zeros; the wave
          omits the small −log 2π and ½log(1 − x⁻²) terms.
        </>
      }
      actions={(ctx) => [
        {
          label: playing ? '■ Stop' : '♪ Listen',
          onClick: () => {
            if (playing) {
              chord.current.stop();
              setPlaying(false);
            } else {
              chord.current.play(Math.round(ctx.target.zeros), () => setPlaying(false));
              setPlaying(true);
            }
          },
        },
      ]}
      readout={(ctx) => {
        const k = Math.round(ctx.target.zeros);
        return (
          <span>
            {k} tone{k > 1 ? 's' : ''}: {freq(GAMMA[0]).toFixed(0)}–{freq(GAMMA[k - 1]).toFixed(0)} Hz
          </span>
        );
      }}
    >
      {(ctx) => <View ctx={ctx} playing={playing} />}
    </Scene>
  );
}

function View({ ctx, playing }: { ctx: SceneCtx<P>; playing: boolean }) {
  const { width: W, height: H } = ctx;
  const th = theme();
  const k = Math.round(ctx.target.zeros);
  const split = H * 0.58;
  const draw = (g: CanvasRenderingContext2D) => {
    // Top: E_k(x) = −Σ wave/√x on a log x axis.
    const xs = logScale([10, 1e6], [16, W - 16]);
    const vals: number[] = [];
    const n = Math.max(200, Math.round(W));
    let m = 0.5;
    for (let i = 0; i <= n; i++) {
      const L = Math.log(10) + ((Math.log(1e6) - Math.log(10)) * i) / n;
      let v = 0;
      for (let q = 0; q < k; q++) {
        const gm = GAMMA[q];
        v -= (2 * (0.5 * Math.cos(gm * L) + gm * Math.sin(gm * L))) / (0.25 + gm * gm);
      }
      vals.push(v);
      m = Math.max(m, Math.abs(v));
    }
    const ys = linear([-m, m], [split - 10, 14]);
    g.strokeStyle = alpha(th.rule, 0.8);
    g.beginPath();
    g.moveTo(16, ys(0));
    g.lineTo(W - 16, ys(0));
    g.stroke();
    g.strokeStyle = th.gold;
    g.lineWidth = 1.5;
    g.beginPath();
    vals.forEach((v, i) => {
      const X = 16 + ((W - 32) * i) / n;
      if (i === 0) g.moveTo(X, ys(v));
      else g.lineTo(X, ys(v));
    });
    g.stroke();
    g.fillStyle = th.inkFaint;
    g.font = `11px ${th.fontSans}`;
    g.fillText('x = 10', xs(10), split + 2);
    g.textAlign = 'right';
    g.fillText('10⁶', xs(1e6), split + 2);
    g.textAlign = 'left';
    // Bottom: spectrum, one bar per zero (x ∝ frequency, height ∝ loudness).
    const fx = linear([0, freq(GAMMA[39]) * 1.03], [16, W - 16]);
    const base = H - 16;
    const top = split + 18;
    const t = performance.now() / 1000;
    for (let q = 0; q < 40; q++) {
      const on = q < k;
      const a = amp(GAMMA[q]) / amp(GAMMA[0]);
      const wob = playing && on ? 0.85 + 0.15 * Math.sin(t * (6 + q)) : 1;
      g.fillStyle = on ? alpha(q === 0 ? th.gold : th.blue, playing ? 1 : 0.8) : alpha(th.inkFaint, 0.35);
      const h = (base - top) * a * wob;
      g.fillRect(fx(freq(GAMMA[q])) - 1.5, base - h, 3, h);
    }
    g.fillStyle = th.inkFaint;
    g.fillText('pitch →', W - 60, base + 12);
  };
  // Keep the bars shimmering while sound plays.
  const [, tick] = useState(0);
  useEffect(() => {
    if (!playing || ctx.reduced) return;
    let raf = requestAnimationFrame(function loop() {
      tick((n) => n + 1);
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, ctx.reduced]);
  return (
    <Canvas2D
      width={W}
      height={H}
      draw={draw}
      label={`The sum of the waves from the first ${k} zeta zeros, and a spectrum with one bar per zero. Press Listen to hear them as a chord.`}
    />
  );
}
