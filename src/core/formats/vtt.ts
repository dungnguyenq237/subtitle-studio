import type { Cue, DocumentMeta, SerializeOptions } from '../types';
import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { vttToCueText, cueTextToVtt, stripMarkup } from '../markup';
import { formatTimestamp } from '../time';
import { isBlank, splitTiming, readTime, toLines, compactLines } from './common';

/** Parse WebVTT. Header, NOTE, STYLE and REGION blocks are preserved verbatim in meta. */
export function parseVtt(text: string, ctx: ParseContext, meta: DocumentMeta): number[] {
  const lines = toLines(text);
  const n = lines.length;
  const cueLines: number[] = [];
  const vtt: NonNullable<DocumentMeta['vtt']> = {};
  let i = 0;
  while (i < n && isBlank(lines[i])) i++;
  const first = /^WEBVTT(?:[ \t](.*))?$/.exec(lines[i] ?? '');
  if (first) {
    const header: string[] = [];
    if (first[1]?.trim()) header.push(first[1].trim());
    i++;
    // Header continuation lines (metadata) until the first blank line.
    while (i < n && !isBlank(lines[i]) && !lines[i].includes('-->')) header.push(lines[i++]);
    if (header.length) vtt.header = header.join('\n');
  } else {
    ctx.problem('missing-header', undefined, { line: i + 1 });
  }
  while (i < n) {
    if (isBlank(lines[i])) { i++; continue; }
    const startLine = i;
    const block: string[] = [];
    while (i < n && !isBlank(lines[i])) block.push(lines[i++]);
    const head = block[0];
    if (/^NOTE(?:[ \t]|$)/.test(head)) { (vtt.notes ??= []).push(block.join('\n')); continue; }
    if (/^STYLE[ \t]*$/.test(head) && !block.some(l => l.includes('-->'))) { (vtt.styles ??= []).push(block.join('\n')); continue; }
    if (/^REGION[ \t]*$/.test(head) && !block.some(l => l.includes('-->'))) { (vtt.regions ??= []).push(block.join('\n')); continue; }
    let t = -1;
    let identifier: string | undefined;
    if (head.includes('-->')) t = 0;
    else if (block.length > 1 && block[1].includes('-->')) { identifier = head.trim(); t = 1; }
    if (t < 0) { ctx.problem('malformed-block', { line: startLine + 1 }, { line: startLine + 1 }); continue; }
    const lineNo = startLine + t + 1;
    const parts = splitTiming(block[t]);
    const start = parts ? readTime(parts.a, ctx, lineNo) : null;
    const end = parts ? readTime(parts.b, ctx, lineNo) : null;
    if (!parts || start === null || end === null) {
      ctx.problem('invalid-timing', { line: lineNo, value: block[t].trim().slice(0, 60) }, { line: lineNo });
      continue;
    }
    const seen = new Set<string>();
    const r = vttToCueText(block.slice(t + 1).join('\n'), f => seen.add(f));
    for (const f of seen) ctx.drop(f);
    const cue: Cue = { id: createCueId(), start, end, text: r.text };
    if (identifier) cue.identifier = identifier;
    if (parts.rest) cue.settings = parts.rest;
    if (r.speaker) cue.speaker = r.speaker;
    ctx.add(cue);
    cueLines.push(lineNo);
  }
  if (Object.keys(vtt).length) meta.vtt = vtt;
  return cueLines;
}

function safeVttBlock(block: string): string {
  return compactLines(block);
}

export function serializeVtt(cues: Cue[], meta: DocumentMeta | undefined, options: SerializeOptions = {}): string {
  const vtt = meta?.vtt;
  const header = vtt?.header ? vtt.header.split('\n').filter(l => !l.includes('-->') && l.trim()) : [];
  const out: string[] = [];
  out.push(['WEBVTT' + (header.length ? ' ' + header[0] : ''), ...header.slice(1)].join('\n'));
  for (const s of vtt?.styles ?? []) out.push(safeVttBlock(s));
  for (const r of vtt?.regions ?? []) out.push(safeVttBlock(r));
  for (const note of vtt?.notes ?? []) out.push(safeVttBlock(note.replace(/-->/g, '- ->')));
  const keep = options.keepIdentifiers !== false;
  for (const c of cues) {
    let body = options.stripFormatting ? cueTextToVtt(stripMarkup(c.text)) : cueTextToVtt(c.text);
    body = compactLines(body).replace(/-->/g, '--&gt;');
    if (c.speaker) {
      const name = c.speaker.replace(/[<>&\r\n]/g, ' ').trim();
      if (name) body = `<v ${name}>${body}`;
    }
    const id = keep && c.identifier ? c.identifier.replace(/[\r\n]/g, ' ').replace(/-->/g, '- ->').trim() : '';
    const timing = `${formatTimestamp(c.start, 'vtt')} --> ${formatTimestamp(c.end, 'vtt')}${c.settings ? ' ' + c.settings.replace(/[\r\n]/g, ' ').trim() : ''}`;
    out.push([id, timing, body].filter((x, k) => k === 1 || x !== '').join('\n'));
  }
  return out.join('\n\n') + '\n';
}
