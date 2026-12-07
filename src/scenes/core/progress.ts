// Per-viewer challenge progress, kept in this browser only (localStorage).
// Every access is guarded: private windows, blocked storage or a missing
// `window` must never break the page — progress is a convenience.

export type ProgressState = 'done' | 'skipped';
export interface ProgressEntry {
  state: ProgressState;
  best?: number;
}
const KEY = 'the-seven:progress:v1';
export const PROGRESS_EVENT = 'seven:progress';

export function readProgress(): Record<string, ProgressEntry> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function writeProgress(id: string, entry: ProgressEntry | null): void {
  try {
    const all = readProgress();
    if (entry) all[id] = entry;
    else delete all[id];
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable: progress just isn't remembered */
  }
  try {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
  } catch {
    /* ignore */
  }
}
