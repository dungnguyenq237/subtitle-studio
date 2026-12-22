/** Literal find & replace across cue text (pure). Offsets refer to the raw cue text, markup included. */
import type { Cue } from '../../core';

export interface Match { id: string; index: number; from: number; to: number }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function searchRegex(query: string, caseSensitive: boolean): RegExp | null {
  if (!query) return null;
  return new RegExp(escape(query), caseSensitive ? 'gu' : 'giu');
}

export function findMatches(cues: readonly Cue[], query: string, caseSensitive: boolean, limit = 100_000): Match[] {
  const re = searchRegex(query, caseSensitive);
  if (!re) return [];
  const out: Match[] = [];
  for (let i = 0; i < cues.length && out.length < limit; i++) {
    const text = cues[i].text;
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      out.push({ id: cues[i].id, index: i, from: m.index, to: m.index + m[0].length });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  return out;
}

/** Ranges of matches inside one text (for highlighting). */
export function matchRanges(text: string, query: string, caseSensitive: boolean): [number, number][] {
  const re = searchRegex(query, caseSensitive);
  if (!re) return [];
  const out: [number, number][] = [];
  for (let m = re.exec(text); m; m = re.exec(text)) { out.push([m.index, m.index + m[0].length]); if (!m[0].length) re.lastIndex++; }
  return out;
}

/** Replace a single match (verifies the text still matches at that position). */
export function replaceMatch(cues: readonly Cue[], match: Match, replacement: string, query: string, caseSensitive: boolean): Cue[] | null {
  const index = cues.findIndex(c => c.id === match.id);
  if (index === -1) return null;
  const text = cues[index].text;
  const found = text.slice(match.from, match.to);
  const same = caseSensitive ? found === query : found.toLocaleLowerCase() === query.toLocaleLowerCase();
  if (!same) return null;
  const next = cues.slice();
  next[index] = { ...cues[index], text: text.slice(0, match.from) + replacement + text.slice(match.to) };
  return next;
}

/** Replace every occurrence. Returns the new cues and the number of replacements. */
export function replaceAll(cues: readonly Cue[], query: string, replacement: string, caseSensitive: boolean): { cues: Cue[]; count: number } {
  const re = searchRegex(query, caseSensitive);
  if (!re) return { cues: cues as Cue[], count: 0 };
  let count = 0;
  const next = cues.map(c => {
    re.lastIndex = 0;
    if (!re.test(c.text)) return c;
    re.lastIndex = 0;
    const text = c.text.replace(re, () => { count++; return replacement; });
    return { ...c, text };
  });
  return { cues: count ? next : (cues as Cue[]), count };
}
