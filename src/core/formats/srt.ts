import type { Cue, SerializeOptions } from '../types';
import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { normalizeSrtText, cueTextToSrt, stripMarkup } from '../markup';
import { formatTimestamp } from '../time';
import { isBlank, isTimingLike, splitTiming, readTime, toLines, compactLines } from './common';

const NUMBER_LINE = /^\s*\d{1,9}\s*$/;

/** Parse SRT (also tolerates dots, missing blank lines, missing numbers). Returns source line per cue. */
export function parseSrt(text: string, ctx: ParseContext): number[] {
  const lines = toLines(text);
  const n = lines.length;
  const cueLines: number[] = [];
  const startsInside = (j: number) =>
    isTimingLike(lines[j]) || (j + 1 < n && NUMBER_LINE.test(lines[j]) && isTimingLike(lines[j + 1]));
  let i = 0;
  while (i < n) {
    if (isBlank(lines[i])) { i++; continue; }
    let identifier: string | undefined;
    let t = -1;
    if (lines[i].includes('-->')) t = i;
    else if (i + 1 < n && lines[i + 1].includes('-->')) { identifier = lines[i].trim(); t = i + 1; }
    if (t < 0) {
      ctx.problem('malformed-block', { line: i + 1 }, { line: i + 1 });
      i++;
      while (i < n && !isBlank(lines[i]) && !startsInside(i)) i++;
      continue;
    }
    const lineNo = t + 1;
    const parts = splitTiming(lines[t]);
    const start = parts ? readTime(parts.a, ctx, lineNo) : null;
    const end = parts ? readTime(parts.b, ctx, lineNo) : null;
    let j = t + 1;
    const textLines: string[] = [];
    while (j < n && !isBlank(lines[j])) {
      if (startsInside(j)) { ctx.note('missing-blank-line', 'info', { line: j + 1 }, { line: j + 1 }); break; }
      textLines.push(lines[j]);
      j++;
    }
    i = j;
    if (start === null || end === null || !parts) {
      ctx.problem('invalid-timing', { line: lineNo, value: lines[t].trim().slice(0, 60) }, { line: lineNo });
      continue;
    }
    if (parts.rest) {
      ctx.note('srt-coordinates', 'info', { line: lineNo }, { line: lineNo });
      ctx.drop('positioning');
    }
    const seen = new Set<string>();
    const cue: Cue = {
      id: createCueId(), start, end,
      text: normalizeSrtText(textLines.join('\n'), f => seen.add(f))
    };
    for (const f of seen) ctx.drop(f);
    if (identifier !== undefined) cue.identifier = identifier;
    ctx.add(cue);
    cueLines.push(lineNo);
  }
  return cueLines;
}

export function serializeSrt(cues: Cue[], options: SerializeOptions = {}): string {
  const blocks = cues.map((c, i) => {
    const id = options.keepIdentifiers && c.identifier && /^\d+$/.test(c.identifier) ? c.identifier : String(i + 1);
    const body = compactLines(options.stripFormatting ? stripMarkup(c.text) : cueTextToSrt(c.text));
    return `${id}\n${formatTimestamp(c.start, 'srt')} --> ${formatTimestamp(c.end, 'srt')}\n${body}`;
  });
  return blocks.length ? blocks.join('\n\n') + '\n' : '';
}
