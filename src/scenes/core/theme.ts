// Reads the design tokens from CSS so canvas drawing uses the same palette
// as the page (single source of truth: src/styles/tokens.css).

export interface Theme {
  bg: string;
  bgRaised: string;
  bgSunken: string;
  rule: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  blue: string;
  teal: string;
  gold: string;
  brown: string;
  rose: string;
  fontSans: string;
  fontSerif: string;
  fontMono: string;
}

const FALLBACK: Theme = {
  bg: '#0b1020',
  bgRaised: '#121a2e',
  bgSunken: '#070b17',
  rule: '#26304a',
  ink: '#e6e8ef',
  inkMuted: '#9aa3b8',
  inkFaint: '#5d6782',
  blue: '#5aa9e6',
  teal: '#3fc1b0',
  gold: '#f2c14e',
  brown: '#c0895a',
  rose: '#e07a7a',
  fontSans: 'system-ui, sans-serif',
  fontSerif: 'Georgia, serif',
  fontMono: 'ui-monospace, monospace',
};

let cached: Theme | null = null;

export function theme(): Theme {
  if (cached) return cached;
  if (typeof document === 'undefined') return FALLBACK;
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => cs.getPropertyValue(name).trim() || fb;
  cached = {
    bg: v('--bg', FALLBACK.bg),
    bgRaised: v('--bg-raised', FALLBACK.bgRaised),
    bgSunken: v('--bg-sunken', FALLBACK.bgSunken),
    rule: v('--rule', FALLBACK.rule),
    ink: v('--ink', FALLBACK.ink),
    inkMuted: v('--ink-muted', FALLBACK.inkMuted),
    inkFaint: v('--ink-faint', FALLBACK.inkFaint),
    blue: v('--blue', FALLBACK.blue),
    teal: v('--teal', FALLBACK.teal),
    gold: v('--gold', FALLBACK.gold),
    brown: v('--brown', FALLBACK.brown),
    rose: v('--rose', FALLBACK.rose),
    fontSans: v('--font-sans', FALLBACK.fontSans),
    fontSerif: v('--font-serif', FALLBACK.fontSerif),
    fontMono: v('--font-mono', FALLBACK.fontMono),
  };
  return cached;
}

/** '#rrggbb' + alpha → 'rgba(...)'. */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
