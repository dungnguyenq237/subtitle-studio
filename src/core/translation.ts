import type { Cue, TranslationImportResult, TranslationRow } from './types';
import { cloneCue } from './cues';
import { detectFormat } from './detect';
import { parseSubtitle } from './parse';

export function translationRows(cues: Cue[]): TranslationRow[] {
  return cues.map((c, i) => ({ id: c.id, index: i + 1, start: c.start, end: c.end, text: c.text }));
}

/** txt: "[1]\ntext\n" blocks separated by a blank line; json: {version:1, cues:[{id,index,text}]} */
export function exportForTranslation(cues: Cue[], format: 'txt' | 'json'): string {
  if (format === 'json') {
    return JSON.stringify({ version: 1, cues: cues.map((c, i) => ({ id: c.id, index: i + 1, text: c.text })) }, null, 2) + '\n';
  }
  return cues.map((c, i) => `[${i + 1}]\n${c.text.replace(/\r\n?/g, '\n').replace(/\n{2,}/g, '\n')}\n`).join('\n');
}

interface Entry { id?: string; index?: number; text: string }

function parseEntries(translated: string): Entry[] {
  const src = translated.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const trimmed = src.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[{') || trimmed === '[]') {
    try {
      const data = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(data) ? data : (data as { cues?: unknown }).cues;
      if (Array.isArray(list)) {
        return list.filter(x => x && typeof x === 'object' && typeof (x as Entry).text === 'string').map(x => {
          const e = x as Record<string, unknown>;
          const entry: Entry = { text: String(e.text).replace(/\r\n?/g, '\n') };
          if (typeof e.id === 'string') entry.id = e.id;
          if (typeof e.index === 'number' && Number.isInteger(e.index)) entry.index = e.index;
          return entry;
        });
      }
    } catch { /* fall through to text */ }
  }
  const lines = src.split('\n');
  if (lines.some(l => /^\s*\[\d{1,7}\](?:\s|$)/.test(l)) && /^\s*\[\d{1,7}\]/.test(trimmed)) {
    const entries: Entry[] = [];
    let cur: Entry | null = null;
    for (const l of lines) {
      const m = /^\s*\[(\d{1,7})\](?:\s+(.*))?$/.exec(l);
      if (m) { if (cur) entries.push(cur); cur = { index: Number(m[1]), text: (m[2] ?? '').trim() }; continue; }
      if (cur) cur.text += (cur.text ? '\n' : '') + l;
    }
    if (cur) entries.push(cur);
    return entries.map(e => ({ ...e, text: e.text.replace(/\n+$/, '').replace(/^\n+/, '') }));
  }
  const fmt = detectFormat(src).format;
  if (fmt && fmt !== 'txt') {
    try {
      return parseSubtitle(src, { format: fmt }).cues.map((c, i) => ({ index: i + 1, text: c.text }));
    } catch { /* plain text */ }
  }
  return trimmed ? trimmed.split(/\n[ \t]*\n/).map((t, i) => ({ index: i + 1, text: t.trim() })) : [];
}

/** Accepts the JSON produced by exportForTranslation, numbered [n] blocks, subtitle files, or blank-line separated text. */
export function importTranslation(source: Cue[], translated: string): TranslationImportResult {
  const entries = parseEntries(String(translated ?? ''));
  const byId = new Map(source.map((c, i) => [c.id, i]));
  const texts = new Map<number, string>();
  let extra = 0;
  for (const e of entries) {
    let idx: number | undefined;
    if (e.id !== undefined && byId.has(e.id)) idx = byId.get(e.id);
    else if (e.index !== undefined && e.index >= 1 && e.index <= source.length) idx = e.index - 1;
    if (idx === undefined) { extra++; continue; }
    texts.set(idx, e.text);
  }
  const missing: number[] = [];
  const cues = source.map((c, i) => {
    const cue = cloneCue(c);
    const t = texts.get(i);
    if (t === undefined || !t.trim()) missing.push(i);
    else {
      cue.text = t;
      if (cue.ass) delete cue.ass.rawText;
    }
    return cue;
  });
  return { cues, missing, extra };
}
