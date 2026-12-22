/** Shared client helpers for the language tools (bilingual subtitles, translation workflow). */
import {
  formatTimestamp, parseSubtitle, stripMarkup, SubtitleError,
  type SubtitleDocument
} from '../../../core';
import type { LoadedInput } from '../../lib/dropzone';
import { describe, t } from '../../lib/i18n';
import { el } from '../../lib/dom';

/** Localized, user-facing message for anything thrown by the engine or browser APIs. */
export function errorMessage(error: unknown): string {
  if (error instanceof SubtitleError) return describe({ code: error.code, message: error.message, params: error.params });
  const e = error as { code?: unknown; message?: unknown } | null;
  if (e && typeof e.code === 'string' && typeof e.message === 'string') return describe({ code: e.code, message: e.message });
  const message = e && typeof e.message === 'string' ? e.message : String(error);
  return t('error.generic', { message });
}

/** Parse a loaded input. Throws a localized Error when nothing usable is found. */
export function parseInput(input: LoadedInput): SubtitleDocument {
  if (!input.text.trim()) throw new Error(t('error.empty'));
  const doc = parseSubtitle(input.text, { filename: input.name, format: input.format ?? undefined, lenient: true });
  if (!doc.cues.length) throw new Error(t('error.noCues'));
  return doc;
}

export const time = (ms: number): string => formatTimestamp(ms, 'srt');

/** Single-line plain preview of cue text, capped. */
export function snippet(text: string, max = 70): string {
  const plain = stripMarkup(text).replace(/\s*\n\s*/g, ' / ').trim();
  return plain.length > max ? plain.slice(0, max - 1) + '…' : plain;
}

/** Base filename without the last extension ("movie.en.srt" → "movie.en"). */
export function baseName(name: string): string {
  const visible = Array.from(name).filter(ch => ch.charCodeAt(0) >= 32).join('');
  const clean = visible.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'subtitles';
  return clean.replace(/\.[a-z0-9]{1,6}$/i, '') || 'subtitles';
}

/** Compact list of 1-based cue numbers: "3, 7, 12 … (+20 more)". */
export function cueList(indexes: number[], max = 25): string {
  const shown = indexes.slice(0, max).map(i => String(i + 1)).join(', ');
  return indexes.length > max ? `${shown} … (+${indexes.length - max})` : shown;
}

/** Simple pager used by the alignment and translation tables. */
export interface Pager {
  root: HTMLElement;
  update(page: number, pages: number): void;
}

export function createPager(label: string, onChange: (delta: number) => void, pageText: (page: number, pages: number) => string, prevText: string, nextText: string): Pager {
  const prev = el('button', { type: 'button', className: 'btn btn--sm', text: prevText, on: { click: () => onChange(-1) } });
  const next = el('button', { type: 'button', className: 'btn btn--sm', text: nextText, on: { click: () => onChange(1) } });
  const info = el('span', { className: 'lang-pager__info', 'aria-live': 'polite' });
  const root = el('nav', { className: 'lang-pager', 'aria-label': label }, prev, info, next);
  return {
    root,
    update(page, pages) {
      root.hidden = pages <= 1;
      prev.disabled = page <= 0;
      next.disabled = page >= pages - 1;
      info.textContent = pageText(page + 1, pages);
    }
  };
}

/** Read a #rrggbb colour input safely. */
export function hexColor(value: string, fallback: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

/** "#rrggbb" → ASS "&H00BBGGRR". */
export function assColour(hex: string): string {
  const h = hexColor(hex, '#ffffff').slice(1);
  return `&H00${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
}
