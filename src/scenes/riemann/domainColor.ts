// Domain coloring: hue encodes arg ζ(s), brightness bands encode log₂|ζ(s)|.
// The cyclic hue map is built from the site palette, interpolated in OKLab
// so it changes evenly. A violet stop is added between rose and blue to close
// the loop; it appears only in this colormap.

export const PHASE_STOPS = ['#5aa9e6', '#3fc1b0', '#f2c14e', '#e07a7a', '#8f7ad6'];

function srgbToLinear(c: number) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function linearToSrgb(c: number) {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
}
function toOklab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = srgbToLinear((n >> 16) & 255);
  const g = srgbToLinear((n >> 8) & 255);
  const b = srgbToLinear(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, A, B]: [number, number, number]): [number, number, number] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** 512-entry RGB lookup table, cyclic over [−π, π). */
export function buildPhaseLut(stops = PHASE_STOPS, size = 512): Uint8Array {
  const labs = stops.map(toOklab);
  const lut = new Uint8Array(size * 3);
  for (let i = 0; i < size; i++) {
    const u = (i / size) * labs.length;
    const k = Math.floor(u);
    const f = u - k;
    const a = labs[k % labs.length];
    const b = labs[(k + 1) % labs.length];
    const e = f * f * (3 - 2 * f); // ease between stops
    const rgb = fromOklab([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]);
    lut.set(rgb, i * 3);
  }
  return lut;
}

/**
 * Write the color for a pixel given its phase (arg ζ) and log₂|ζ|.
 * `bandContrast` and `saturation` in [0, 1] let the caller fade detail that
 * changes faster than a pixel can show (otherwise it aliases into moiré).
 */
export function shade(
  phase: number,
  lg: number,
  bandContrast: number,
  saturation: number,
  lut: Uint8Array,
  out: Uint8ClampedArray,
  o: number,
) {
  if (!Number.isFinite(lg) || Number.isNaN(phase)) {
    out[o] = out[o + 1] = out[o + 2] = 12;
    out[o + 3] = 255;
    return;
  }
  const size = lut.length / 3;
  const idx = Math.min(size - 1, Math.floor(((phase + Math.PI) / (2 * Math.PI)) * size)) * 3;
  // Brightness rises across each doubling of |ζ| then drops: contour bands.
  const band = lg - Math.floor(lg);
  const k = 0.6 + bandContrast * (0.34 * Math.pow(band, 0.7) - 0.17);
  const g = NEUTRAL * (1 - saturation);
  out[o] = (lut[idx] * saturation + g) * k;
  out[o + 1] = (lut[idx + 1] * saturation + g) * k;
  out[o + 2] = (lut[idx + 2] * saturation + g * 1.12) * k;
  out[o + 3] = 255;
}

const NEUTRAL = 118;
