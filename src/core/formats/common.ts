import type { ParseContext } from '../cues';
import { tryParseTimestamp, parseTimestampLoose, formatTimestamp } from '../time';

export const isBlank = (s: string): boolean => s.trim() === '';

/** A line that plausibly is a cue timing line (two timestamps around an arrow). */
const TIMING_LIKE = /^\s*(?:\d{1,9}[:.])?\d{1,2}[:.]\d{1,2}(?:[:.,]\d{1,3})?\s*-->/;
export const isTimingLike = (s: string): boolean => TIMING_LIKE.test(s);

export interface TimingParts { a: string; b: string; rest: string }

export function splitTiming(line: string): TimingParts | null {
  const idx = line.indexOf('-->');
  if (idx < 0) return null;
  const a = line.slice(0, idx).trim();
  const after = line.slice(idx + 3).trim();
  const sp = after.search(/\s/);
  return sp < 0 ? { a, b: after, rest: '' } : { a, b: after.slice(0, sp), rest: after.slice(sp + 1).trim() };
}

/** Strict, then tolerant timestamp parse. Tolerant reads are reported (or rejected in strict mode). */
export function readTime(raw: string, ctx: ParseContext, line: number): number | null {
  const strict = tryParseTimestamp(raw);
  if (strict !== null) return strict;
  const loose = ctx.lenient ? parseTimestampLoose(raw) : null;
  if (loose !== null) {
    ctx.note('timestamp-repaired', 'warning', { line, value: raw.slice(0, 40), fixed: formatTimestamp(loose, 'srt') }, { line });
  }
  return loose;
}

/** Split text into lines after CRLF/CR normalization (BOM removed). */
export function toLines(text: string): string[] {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
}

/** Remove blank lines inside cue text (they would terminate a block in line-based formats). */
export function compactLines(text: string): string {
  return text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '').join('\n');
}
