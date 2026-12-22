import type { Cue, TextExtractOptions } from './types';
import { stripMarkup, decodeEntities } from './markup';
import { parseSubtitle } from './parse';
import { detectFormat } from './detect';
import { stripLeadingStamp } from './formats/txt';
import { toLines } from './formats/common';

const SENTENCE_END = /[.!?…。！？]["'”’»)\]]*$/;
const CAPS_SPEAKER = /^(?:>>\s*)?[A-Z][A-Z0-9 .'-]{0,30}:\s+/;
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Transcript text from cues. */
export function cuesToPlainText(cues: Cue[], options: TextExtractOptions = {}): string {
  const strip = options.stripFormatting !== false;
  const keepSpeakers = options.keepSpeakers !== false;
  type Item = { lines: string[]; speaker?: string; start: number; end: number };
  const items: Item[] = [];
  const emitted: string[] = [];
  for (const c of cues) {
    let lines = (strip ? stripMarkup(c.text) : c.text).split('\n').map(l => l.trim()).filter(Boolean);
    if (!keepSpeakers) lines = lines.map(l => l.replace(CAPS_SPEAKER, '')).filter(Boolean);
    if (options.dedupeRolling) {
      // Skip the longest prefix of this cue that repeats the end of what was already emitted.
      let k = Math.min(lines.length, emitted.length);
      for (; k > 0; k--) {
        let ok = true;
        for (let q = 0; q < k && ok; q++) ok = norm(lines[q]) === norm(emitted[emitted.length - k + q]);
        if (ok) break;
      }
      lines = lines.slice(k);
      lines = lines.filter((l, q) => q === 0 ? true : norm(l) !== norm(lines[q - 1]));
      if (!lines.length) continue;
      emitted.push(...lines);
      if (emitted.length > 16) emitted.splice(0, emitted.length - 16);
    }
    if (!lines.length) continue;
    const item: Item = { lines, start: c.start, end: c.end };
    if (keepSpeakers && c.speaker) item.speaker = c.speaker;
    items.push(item);
  }
  if (options.mergeParagraphs) {
    const paras: string[] = [];
    let cur = '';
    let prev: Item | undefined;
    for (const it of items) {
      const joined = it.lines.join(' ');
      const speakerChange = prev !== undefined && (it.speaker ?? '') !== (prev.speaker ?? '');
      const breakHere = prev !== undefined && (speakerChange || (SENTENCE_END.test(cur) && it.start - prev.end > 2000));
      if (breakHere) { paras.push(cur); cur = ''; }
      if (!cur && it.speaker) cur = `${it.speaker}: `;
      cur += (cur && !cur.endsWith(' ') ? ' ' : '') + joined;
      prev = it;
    }
    if (cur) paras.push(cur);
    return paras.length ? paras.join('\n\n') + '\n' : '';
  }
  const sep = options.blankLineBetween ? '\n\n' : '\n';
  const out = items.map(it => (it.speaker ? `${it.speaker}: ` : '') + it.lines.join(' '));
  return out.length ? out.join(sep) + '\n' : '';
}

/* ---------- removeTimestamps ---------- */
const TIMING_LINE = /^\s*(?:\d{1,9}[:.])?\d{1,2}[:.]\d{1,2}(?:[.,:]\d{1,3})?\s*-{1,2}>/;
const SBV_LINE = /^\s*\d{1,9}:\d{2}:\d{2}[.,]\d{3},\d{1,9}:\d{2}:\d{2}[.,]\d{3}\s*$/;
const BRACKET_STAMP = /\[(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?\]/g;
const RANGE_ONLY = /^\s*[[(]?(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?[\])]?\s*(?:[-–—]|to|-->)?\s*(?:[[(]?(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?[\])]?)?\s*$/;

/**
 * Remove timestamps and sequence numbers from subtitle files OR plain transcripts with timestamps.
 * Numbers inside dialogue ("I have 3 cats", "at 10:30 tonight") are kept.
 */
export function removeTimestamps(text: string, options: { keepBlankLines?: boolean; stripFormatting?: boolean } = {}): string {
  const lines = toLines(String(text ?? ''));
  const fmt = detectFormat(text).format;
  const subtitleContext = fmt !== null && fmt !== 'txt';
  const strongStamp = (raw: string) => /\d:\d{2}:\d{2}|[.,]\d{1,3}/.test(raw);
  const nonEmpty = lines.filter(l => l.trim()).length;
  const bare = lines.filter(l => { const m = /^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}/.exec(l); return m && stripLeadingStamp(l); }).length;
  const transcriptStamps = bare >= 2 && bare >= nonEmpty * 0.3;

  if (fmt === 'ass' || fmt === 'ssa' || fmt === 'ttml' || fmt === 'dfxp') {
    // Structured formats: emit the dialogue text only (requires parsing; done lazily to avoid a cycle).
    return structuredText(text, options);
  }
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (subtitleContext) {
      if (i === 0 && /^\s*WEBVTT/.test(line)) continue;
      if (TIMING_LINE.test(line) || SBV_LINE.test(line)) {
        // Drop a preceding cue number / identifier line.
        if (out.length && /^\s*\d+\s*$/.test(out[out.length - 1])) out.pop();
        continue;
      }
      if (/^\s*\d+\s*$/.test(line) && i + 1 < lines.length && (TIMING_LINE.test(lines[i + 1]) || SBV_LINE.test(lines[i + 1]))) continue;
      if (fmt === 'vtt' && /^(NOTE|STYLE|REGION)(\s|$)/.test(line)) {
        while (i + 1 < lines.length && lines[i + 1].trim()) i++;
        continue;
      }
      if (fmt === 'vtt') line = line.replace(/<v(?:\.[^\s>]*)?\s+([^>]*)>/g, '$1: ').replace(/<\/v>/g, '').replace(/<\d{1,2}:[\d:.]+>/g, '');
      if (fmt === 'vtt') line = decodeEntities(line.replace(/<\/?(?:c|lang|ruby|rt)(?:[.\s][^>]*)?>/g, ''));
    } else {
      if (RANGE_ONLY.test(line) && /\d:\d{2}/.test(line)) continue;
      const lead = stripLeadingStamp(line);
      if (lead) {
        const raw = /^\s*[[(]?([\d:.,]+)/.exec(line)?.[1] ?? '';
        const bracketed = /^\s*[[(]/.test(line);
        if (bracketed || transcriptStamps || strongStamp(raw)) line = lead.rest;
      }
      line = line.replace(BRACKET_STAMP, '').replace(/\s{2,}/g, ' ');
    }
    if (options.stripFormatting) line = stripMarkup(line);
    out.push(line.replace(/\s+$/, ''));
  }
  return finishLines(out, options.keepBlankLines);
}

function finishLines(out: string[], keepBlank?: boolean): string {
  const result: string[] = [];
  for (const l of out) {
    if (!l.trim()) { if (keepBlank && result.length && result[result.length - 1] !== '') result.push(''); continue; }
    result.push(l.trim());
  }
  while (result.length && result[result.length - 1] === '') result.pop();
  return result.length ? result.join('\n') + '\n' : '';
}

function structuredText(text: string, options: { keepBlankLines?: boolean; stripFormatting?: boolean }): string {
  let doc;
  try { doc = parseSubtitle(text); } catch { return finishLines(toLines(text), options.keepBlankLines); }
  const out: string[] = [];
  for (const c of doc.cues) {
    const body = options.stripFormatting ? stripMarkup(c.text) : c.text;
    out.push(...body.split('\n').map((l, k) => (k === 0 && c.speaker ? `${c.speaker}: ${l}` : l)));
    if (options.keepBlankLines) out.push('');
  }
  return finishLines(out, options.keepBlankLines);
}
