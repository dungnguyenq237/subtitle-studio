import type { Cue, SerializeOptions } from '../types';
import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { stripMarkup } from '../markup';
import { formatTimestamp } from '../time';
import { isBlank, readTime, toLines, compactLines } from './common';

const SBV_TIMING = /^\s*([0-9:.,]{4,20})\s*,\s*([0-9:.,]{4,20})\s*$/;

function splitSbvTiming(line: string): [string, string] | null {
  // "0:00:01.000,0:00:03.500" — the separating comma is the one followed by a timestamp.
  const m = /^\s*(\d{1,9}:\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?)\s*,\s*(\d{1,9}:\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?)\s*$/.exec(line);
  if (m) return [m[1], m[2]];
  const loose = SBV_TIMING.exec(line);
  return loose ? [loose[1], loose[2]] : null;
}

export function parseSbv(text: string, ctx: ParseContext): number[] {
  const lines = toLines(text);
  const cueLines: number[] = [];
  let i = 0;
  while (i < lines.length) {
    if (isBlank(lines[i])) { i++; continue; }
    const start = i;
    const block: string[] = [];
    while (i < lines.length && !isBlank(lines[i])) block.push(lines[i++]);
    const parts = splitSbvTiming(block[0]);
    if (!parts) { ctx.problem('malformed-block', { line: start + 1 }, { line: start + 1 }); continue; }
    const s = readTime(parts[0], ctx, start + 1), e = readTime(parts[1], ctx, start + 1);
    if (s === null || e === null) {
      ctx.problem('invalid-timing', { line: start + 1, value: block[0].trim().slice(0, 60) }, { line: start + 1 });
      continue;
    }
    ctx.add({ id: createCueId(), start: s, end: e, text: block.slice(1).join('\n').replace(/\[br\]/gi, '\n') });
    cueLines.push(start + 1);
  }
  return cueLines;
}

export function serializeSbv(cues: Cue[], _options: SerializeOptions = {}): string {
  if (!cues.length) return '';
  return cues.map(c => `${formatTimestamp(c.start, 'sbv')},${formatTimestamp(c.end, 'sbv')}\n${compactLines(stripMarkup(c.text))}`).join('\n\n') + '\n';
}
