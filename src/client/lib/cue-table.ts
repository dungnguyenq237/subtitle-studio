/** Cue preview tables (safe DOM, capped rows). */
import { formatTimestamp, stripMarkup, type Cue } from '../../core';
import { el } from './dom';
import { t } from './i18n';

export interface CueTableOptions {
  caption?: string;
  limit?: number;
  /** Indexes to highlight as changed. */
  changed?: Set<number>;
  /** Show markup-stripped text. */
  plain?: boolean;
  /** Extra column renderer (e.g. status badges). */
  extra?: { header: string; cell: (cue: Cue, index: number) => Node | string };
  /** Make rows clickable. */
  onSelect?: (index: number) => void;
  /** Starting index offset for numbering. */
  startIndex?: number;
}

export function cueTable(cues: Cue[], o: CueTableOptions = {}): HTMLElement {
  const limit = o.limit ?? 200;
  const start = o.startIndex ?? 0;
  const rows = cues.slice(0, limit).map((cue, i) => {
    const index = start + i;
    const row = el('tr', { dataset: { index: String(index) } },
      el('td', { className: 'num', text: String(index + 1) }),
      el('td', { className: 'timecode', text: formatTimestamp(cue.start, 'srt') }),
      el('td', { className: 'timecode', text: formatTimestamp(cue.end, 'srt') }),
      el('td', { className: 'text', text: o.plain ? stripMarkup(cue.text) : cue.text, 'data-user-content': '' }),
      o.extra ? el('td', {}, o.extra.cell(cue, index)) : null);
    if (o.changed?.has(index)) row.dataset.changed = 'true';
    if (o.onSelect) {
      row.tabIndex = 0;
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => o.onSelect!(index));
      row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onSelect!(index); } });
    }
    return row;
  });
  const table = el('table', { className: 'table' },
    o.caption ? el('caption', { className: 'visually-hidden', text: o.caption }) : null,
    el('thead', {}, el('tr', {},
      el('th', { scope: 'col', text: t('cue.number') }),
      el('th', { scope: 'col', text: t('cue.start') }),
      el('th', { scope: 'col', text: t('cue.end') }),
      el('th', { scope: 'col', text: t('cue.text') }),
      o.extra ? el('th', { scope: 'col', text: o.extra.header }) : null)),
    el('tbody', {}, ...rows));
  const wrap = el('div', { className: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': o.caption ?? t('cue.text') }, table);
  if (cues.length > limit) wrap.append(el('p', { className: 'field__hint', style: 'padding:.5rem .75rem', text: `+${cues.length - limit}` }));
  return wrap;
}
