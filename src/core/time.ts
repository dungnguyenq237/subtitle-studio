import { subtitleError } from './messages';

export type TimestampStyle = 'srt' | 'vtt' | 'ass' | 'sbv' | 'ttml';

/** Strict: [h+:]mm:ss[.,]f{1,3}  (minutes/seconds are exactly two digits and < 60). */
const STRICT = /^(?:(\d{1,9}):)?(\d{2}):(\d{2})(?:[.,](\d{1,3}))?$/;

function fractionMs(frac: string | undefined): number {
  if (!frac) return 0;
  return Number(frac.padEnd(3, '0'));
}

function assemble(h: number, m: number, s: number, ms: number): number {
  const total = ((h * 60 + m) * 60 + s) * 1000 + ms;
  return Number.isSafeInteger(total) ? total : NaN;
}

/**
 * Parse "01:02:03,456", "02:03.456", "0:01:02.45" (ASS centiseconds), "0:00:01.000" (SBV).
 * Throws SubtitleError('invalid-timestamp').
 */
export function parseTimestamp(value: string): number {
  const raw = String(value ?? '');
  const m = STRICT.exec(raw.trim());
  if (m) {
    const mm = Number(m[2]), ss = Number(m[3]);
    if (mm < 60 && ss < 60) {
      const t = assemble(Number(m[1] ?? 0), mm, ss, fractionMs(m[4]));
      if (!Number.isNaN(t)) return t;
    }
  }
  throw subtitleError('invalid-timestamp', { value: raw.trim().slice(0, 40) });
}

/** Strict parse that returns null instead of throwing. */
export function tryParseTimestamp(value: string): number | null {
  const m = STRICT.exec(value.trim());
  if (!m) return null;
  const mm = Number(m[2]), ss = Number(m[3]);
  if (mm >= 60 || ss >= 60) return null;
  const t = assemble(Number(m[1] ?? 0), mm, ss, fractionMs(m[4]));
  return Number.isNaN(t) ? null : t;
}

/**
 * Tolerant parse for malformed files: any of . , : as the fraction separator, missing leading zeros,
 * one or two digit fractions, "." between h/m/s. Returns null when the value cannot be recovered.
 * Values are not range-normalized (minutes/seconds must still be < 60) so nothing is guessed.
 */
const LOOSE = /^(\d{1,9})[:.](\d{1,2})[:.](\d{1,2})(?:[.,:](\d{1,3}))?$|^(\d{1,2})[:.](\d{1,2})[.,](\d{1,3})$/;
export function parseTimestampLoose(value: string): number | null {
  const v = value.trim();
  const strict = tryParseTimestamp(v);
  if (strict !== null) return strict;
  const m = LOOSE.exec(v);
  if (!m) return null;
  let h: number, mi: number, s: number, frac: string | undefined;
  if (m[1] !== undefined) { h = Number(m[1]); mi = Number(m[2]); s = Number(m[3]); frac = m[4]; }
  else { h = 0; mi = Number(m[5]); s = Number(m[6]); frac = m[7]; }
  if (mi >= 60 || s >= 60) return null;
  const t = assemble(h, mi, s, fractionMs(frac));
  return Number.isNaN(t) ? null : t;
}

const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

function sanitizeMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0;
  const r = Math.round(ms);
  return r < 0 ? 0 : Math.min(r, Number.MAX_SAFE_INTEGER);
}

/** Format ms for a target syntax. srt=00:00:01,000 vtt=00:00:01.000 ass=0:00:01.00 sbv=0:00:01.000 ttml=00:00:01.000 */
export function formatTimestamp(ms: number, style: TimestampStyle): string {
  const t = sanitizeMs(ms);
  if (style === 'ass') {
    const cs = Math.round(t / 10);
    const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, s = Math.floor(cs / 100) % 60;
    return `${h}:${pad(m)}:${pad(s)}.${pad(cs % 100)}`;
  }
  const h = Math.floor(t / 3600000), m = Math.floor(t / 60000) % 60, s = Math.floor(t / 1000) % 60;
  const frac = pad(t % 1000, 3);
  if (style === 'sbv') return `${h}:${pad(m)}:${pad(s)}.${frac}`;
  return `${pad(h)}:${pad(m)}:${pad(s)}${style === 'srt' ? ',' : '.'}${frac}`;
}

/** Human duration, e.g. "1:02:03.4" or "4.2 s" */
export function formatDuration(ms: number): string {
  const t = sanitizeMs(Math.abs(ms));
  const sign = ms < 0 ? '-' : '';
  if (t < 60000) {
    const s = Math.round(t / 100) / 10;
    return `${sign}${s % 1 === 0 ? s.toFixed(0) : s.toFixed(1)} s`;
  }
  const tenths = Math.round(t / 100);
  const h = Math.floor(tenths / 36000), m = Math.floor(tenths / 600) % 60, s = Math.floor(tenths / 10) % 60, d = tenths % 10;
  const tail = `${pad(s)}.${d}`;
  return h > 0 ? `${sign}${h}:${pad(m)}:${tail}` : `${sign}${m}:${tail}`;
}
