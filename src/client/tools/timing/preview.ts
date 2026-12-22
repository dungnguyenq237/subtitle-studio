/** Before/after previews for re-timing tools: cue table with original timing, and a bar timeline. */
import { formatTimestamp, type Cue } from '../../../core';
import { cueTable } from '../../lib/cue-table';
import { el } from '../../lib/dom';
import { ui } from '../../lib/i18n';
import { shortClock, signedSeconds } from './common';

/** Map original cues by id (falls back to index when ids are missing or duplicated). */
export function originals(before: Cue[]): (cue: Cue, index: number) => Cue | undefined {
  const byId = new Map<string, Cue>();
  let unique = true;
  for (const c of before) { if (byId.has(c.id)) unique = false; byId.set(c.id, c); }
  return (cue, index) => (unique && cue.id && byId.has(cue.id) ? byId.get(cue.id) : before[index]);
}

/**
 * Result table: # / new start / new end / text / original start + change.
 * Rows whose timing changed are highlighted AND described in text (never colour alone).
 */
export function compareTable(before: Cue[], after: Cue[], options: { from?: number; caption: string; limit?: number }): HTMLElement {
  const find = originals(before);
  const from = Math.max(0, Math.min(options.from ?? 0, Math.max(0, after.length - 1)));
  const slice = after.slice(from);
  const changed = new Set<number>();
  slice.forEach((cue, i) => {
    const o = find(cue, from + i);
    if (!o || o.start !== cue.start || o.end !== cue.end) changed.add(from + i);
  });
  return cueTable(slice, {
    caption: options.caption,
    limit: options.limit ?? 200,
    startIndex: from,
    changed,
    extra: {
      header: ui('colOriginal'),
      cell: (cue, index) => {
        const o = find(cue, index);
        if (!o) return '';
        const delta = cue.start - o.start;
        return el('span', { className: 'timing-delta' },
          el('span', { className: 'timecode', text: formatTimestamp(o.start, 'srt') }),
          el('span', { className: delta ? 'timing-delta__change' : 'timing-delta__same', text: delta ? signedSeconds(delta) : ui('unchanged') }));
      }
    }
  });
}

/**
 * Two-row bar chart of real cue positions (before vs after) for `count` cues starting at `from`.
 * Decorative for assistive tech (the table carries the same data); the caption states the window.
 * Returns null when the bars would be too narrow to read.
 */
export function timelineCompare(before: Cue[], after: Cue[], options: { from?: number; count?: number } = {}): HTMLElement | null {
  const count = options.count ?? 8;
  const find = originals(before);
  const start = Math.max(0, Math.min(options.from ?? 0, Math.max(0, after.length - 1)));
  const afterSlice = after.slice(start, start + count);
  const pairs = afterSlice.map((cue, i) => ({ cue, orig: find(cue, start + i), n: start + i + 1 }));
  const all = pairs.flatMap(p => (p.orig ? [p.cue, p.orig] : [p.cue]));
  if (!all.length) return null;
  const min = Math.min(...all.map(c => c.start));
  const max = Math.max(...all.map(c => c.end), min + 1);
  const span = max - min;
  // Cues spread over a long window would render as unreadable slivers; the table carries the same data.
  const averageWidth = all.reduce((sum, c) => sum + (c.end - c.start), 0) / all.length / span;
  if (averageWidth < 0.015) return null;
  const pct = (ms: number) => ((ms - min) / span) * 100;

  const track = (label: string, items: { cue: Cue; n: number }[]) => el('div', { className: 'timeline__row' },
    el('span', { className: 'timeline__label', text: label }),
    el('div', { className: 'timeline__track', dir: 'ltr' }, ...items.map(({ cue, n }) => el('span', {
      className: 'timeline__bar',
      style: `left:${pct(cue.start).toFixed(3)}%;width:${Math.max(0.6, pct(cue.end) - pct(cue.start)).toFixed(3)}%`,
      title: `#${n} ${formatTimestamp(cue.start, 'srt')} → ${formatTimestamp(cue.end, 'srt')}`,
      text: String(n)
    }))));

  return el('figure', { className: 'timeline' },
    el('figcaption', { className: 'timeline__caption', text: ui('timelineCaption', { count: afterSlice.length, from: shortClock(min), to: shortClock(max) }) }),
    el('div', { className: 'timeline__chart', 'aria-hidden': 'true' },
      track(ui('before'), pairs.filter(p => p.orig).map(p => ({ cue: p.orig as Cue, n: p.n }))),
      track(ui('after'), pairs.map(p => ({ cue: p.cue, n: p.n }))),
      el('div', { className: 'timeline__axis', dir: 'ltr' },
        el('span', { text: shortClock(min) }),
        el('span', { text: shortClock(max) }))));
}

/** Short one-line label for a cue in a <select>. */
export function cueOptionLabel(cue: Cue, index: number, plain: (text: string) => string): string {
  const text = plain(cue.text).replace(/\s+/g, ' ').trim();
  return `#${index + 1}  ${formatTimestamp(cue.start, 'srt')}  ${text.length > 48 ? text.slice(0, 47) + '…' : text}`;
}
