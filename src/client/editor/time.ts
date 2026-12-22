/**
 * Editor timecodes (pure, no DOM). Display format is HH:MM:SS.mmm; input accepts "." or "," as the
 * millisecond separator and optional hours/minutes, so "1:02.5", "62.5" and "00:01:02,500" are equal.
 */

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** 62500 → "00:01:02.500" */
export function formatTime(ms: number): string {
  const sign = ms < 0 ? '-' : '';
  let v = Math.round(Math.abs(ms));
  const msPart = v % 1000; v = (v - msPart) / 1000;
  const s = v % 60; v = (v - s) / 60;
  const m = v % 60; const h = (v - m) / 60;
  return `${sign}${pad(h)}:${pad(m)}:${pad(s)}.${pad(msPart, 3)}`;
}

/** Short clock for rulers and compact labels: "1:05", "1:02:05", with tenths when `fraction` is set. */
export function formatClock(ms: number, fraction = false): string {
  const total = Math.max(0, ms);
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor(total / 60_000) % 60;
  const s = Math.floor(total / 1000) % 60;
  const tenths = Math.floor(total / 100) % 10;
  const tail = fraction ? `.${tenths}` : '';
  return h ? `${h}:${pad(m)}:${pad(s)}${tail}` : `${m}:${pad(s)}${tail}`;
}

/** Seconds with one decimal: 2345 → "2.3" (locale formatting is applied by callers when needed). */
export const seconds = (ms: number, digits = 1): string => (ms / 1000).toFixed(digits);

export const MAX_TIME = 100 * 3_600_000 - 1;

/** Parse a user-typed timecode. Returns null when invalid. */
export function parseTime(input: string): number | null {
  const value = input.trim();
  const m = /^(?:(?:(\d{1,3}):)?(\d{1,2}):)?(\d{1,6})(?:[.,](\d{1,3}))?$/.exec(value);
  if (!m) return null;
  const [, hs, ms, ss, frac] = m;
  const h = hs ? Number(hs) : 0;
  const min = ms ? Number(ms) : 0;
  const sec = Number(ss);
  // When a larger unit is present the smaller ones must be in range (no "1:75").
  if (ms !== undefined && sec > 59) return null;
  if (hs !== undefined && min > 59) return null;
  const milli = frac ? Number(frac.padEnd(3, '0')) : 0;
  const total = ((h * 60 + min) * 60 + sec) * 1000 + milli;
  return Number.isSafeInteger(total) && total <= MAX_TIME ? total : null;
}
