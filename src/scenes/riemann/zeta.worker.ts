// Off-main-thread domain coloring of ζ(s). Renders in row chunks and yields
// between them so a newer request can cancel an older one.

import { zeta } from '~/lib/math/zeta';
import { buildPhaseLut, shade } from './domainColor';

export interface RenderRequest {
  id: number;
  cx: number; // σ at center
  cy: number; // t at center
  upp: number; // units per bitmap pixel
  w: number;
  h: number;
}
export interface RenderResult {
  id: number;
  w: number;
  h: number;
  pixels: Uint8ClampedArray;
}

const lut = buildPhaseLut();
let latest = 0;

self.onmessage = async (e: MessageEvent<RenderRequest>) => {
  const req = e.data;
  latest = req.id;
  const { w, h, cx, cy, upp } = req;
  const px = new Uint8ClampedArray(w * h * 4);
  const ph = new Float32Array(w * h);
  const lg = new Float32Array(w * h);
  const CHUNK = 24;
  for (let j0 = 0; j0 < h; j0 += CHUNK) {
    for (let j = j0; j < Math.min(h, j0 + CHUNK); j++) {
      const t = cy - (j + 0.5 - h / 2) * upp;
      for (let i = 0; i < w; i++) {
        const sigma = cx + (i + 0.5 - w / 2) * upp;
        const z = zeta({ re: sigma, im: t });
        ph[j * w + i] = Math.atan2(z.im, z.re);
        lg[j * w + i] = Math.log2(Math.hypot(z.re, z.im));
      }
    }
    await new Promise((r) => setTimeout(r, 0));
    if (latest !== req.id) return; // superseded
  }
  // Anti-moiré: measure how fast bands and hue change per pixel and fade
  // whatever changes faster than the pixel grid can resolve.
  const wrap = (d: number) => (d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const o = j * w + i;
      const r = i + 1 < w ? o + 1 : o - 1;
      const d = j + 1 < h ? o + w : o - w;
      const band = Math.max(Math.abs(lg[r] - lg[o]), Math.abs(lg[d] - lg[o])) || 0;
      const turn = Math.max(Math.abs(wrap(ph[r] - ph[o])), Math.abs(wrap(ph[d] - ph[o]))) || 0;
      const contrast = clamp01(1 - (band - 0.18) / 0.3);
      const sat = clamp01(1 - (turn - 0.5) / 0.9);
      shade(ph[o], lg[o], contrast, 0.25 + 0.75 * sat, lut, px, o * 4);
    }
  }
  const msg: RenderResult = { id: req.id, w, h, pixels: px };
  (self as unknown as Worker).postMessage(msg, [px.buffer]);
};

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
