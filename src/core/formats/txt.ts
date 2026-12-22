import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { toLines } from './common';

/** Leading transcript timestamp: [00:01:02], (01:02), 00:01:02.500, 0:03 — optionally followed by a separator. */
export const LEADING_TIMESTAMP = /^\s*([[(]?)((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)([\])]?)(?=\s|$|[-–—:])/;

function stampMs(v: string): number | null {
  const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(v);
  if (!m) return null;
  const mi = Number(m[2]), s = Number(m[3]);
  if (s >= 60 || (m[1] !== undefined && mi >= 60)) return null;
  return ((Number(m[1] ?? 0) * 60 + mi) * 60 + s) * 1000 + (m[4] ? Number(m[4].padEnd(3, '0')) : 0);
}

export function stripLeadingStamp(line: string): { ms: number; rest: string } | null {
  const m = LEADING_TIMESTAMP.exec(line);
  if (!m || (m[1] === '[' && m[3] !== ']') || (m[1] === '(' && m[3] !== ')')) return null;
  const ms = stampMs(m[2]);
  if (ms === null) return null;
  const rest = line.slice(m[0].length).replace(/^\s*[-–—]?\s*/, '');
  return { ms, rest };
}

/** Plain text: timestamped lines start cues; otherwise each paragraph is a cue of `duration` ms. */
export function parseTxt(text: string, ctx: ParseContext, duration: number): number[] {
  const lines = toLines(text);
  const cueLines: number[] = [];
  const dur = Number.isSafeInteger(duration) && duration > 0 ? duration : 2000;
  const stamped = lines.map(l => stripLeadingStamp(l));
  const nonEmpty = lines.filter(l => l.trim()).length;
  const stampCount = stamped.filter(Boolean).length;
  if (stampCount > 0 && stampCount >= Math.max(1, Math.ceil(nonEmpty * 0.3))) {
    const items: { start: number; lines: string[]; line: number }[] = [];
    for (let i = 0; i < lines.length; i++) {
      const s = stamped[i];
      if (s) items.push({ start: s.ms, lines: s.rest.trim() ? [s.rest.trim()] : [], line: i + 1 });
      else if (lines[i].trim() && items.length) items[items.length - 1].lines.push(lines[i].trim());
    }
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      if (!it.lines.length) continue;
      let end = it.start + dur;
      for (let j = k + 1; j < items.length && j < k + 50; j++) if (items[j].start > it.start) { end = items[j].start; break; }
      ctx.add({ id: createCueId(), start: it.start, end, text: it.lines.join('\n') });
      cueLines.push(it.line);
    }
    ctx.note('txt-timestamps', 'info');
    return cueLines;
  }
  let para: string[] = [];
  let paraLine = 0;
  const flush = () => {
    if (!para.length) return;
    const start = ctx.cues.length * dur;
    ctx.add({ id: createCueId(), start, end: start + dur, text: para.join('\n') });
    cueLines.push(paraLine);
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) { flush(); continue; }
    if (!para.length) paraLine = i + 1;
    para.push(lines[i].trim());
  }
  flush();
  if (cueLines.length) ctx.note('txt-generated-timing', 'info', { duration: dur });
  return cueLines;
}
