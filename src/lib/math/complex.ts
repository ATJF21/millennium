// Minimal complex arithmetic. Values are plain objects so hot loops can
// inline re/im without allocation when they need to.

export interface C {
  re: number;
  im: number;
}

export const c = (re: number, im = 0): C => ({ re, im });
export const add = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
export const sub = (a: C, b: C): C => ({ re: a.re - b.re, im: a.im - b.im });
export const mul = (a: C, b: C): C => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const div = (a: C, b: C): C => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
export const scale = (a: C, k: number): C => ({ re: a.re * k, im: a.im * k });
export const abs = (a: C): number => Math.hypot(a.re, a.im);
export const arg = (a: C): number => Math.atan2(a.im, a.re);
export const exp = (a: C): C => {
  const m = Math.exp(a.re);
  return { re: m * Math.cos(a.im), im: m * Math.sin(a.im) };
};
/** Principal branch. */
export const log = (a: C): C => ({ re: Math.log(abs(a)), im: arg(a) });
export const sin = (a: C): C => ({
  re: Math.sin(a.re) * Math.cosh(a.im),
  im: Math.cos(a.re) * Math.sinh(a.im),
});
/** Real base to a complex power: b^s for b > 0. */
export const rpow = (b: number, s: C): C => {
  const lb = Math.log(b);
  const m = Math.exp(s.re * lb);
  return { re: m * Math.cos(s.im * lb), im: m * Math.sin(s.im * lb) };
};
