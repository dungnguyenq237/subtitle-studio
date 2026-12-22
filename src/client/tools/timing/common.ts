/**
 * Shared helpers for the timing & structure tools (sync, drift, frame rate, merge, split).
 * Pure parsing/formatting lives at the top (no DOM); DOM builders use el()/textContent only.
 */
import {
  analyzeLoss, extensionFor, formatTimestamp, mimeFor, parseSubtitle, safeFilename, serializeSubtitle, SubtitleError,
  type Cue, type LossReport, type OutputFormat, type SubtitleDocument, type SubtitleFormat
} from '../../../core';
import type { LoadedInput } from '../../lib/dropzone';
import { describe, locale, t, ui } from '../../lib/i18n';
import { getPref, setPref } from '../../lib/storage';

/** Largest accepted shift/offset (24 h), same limit as the v1 offset calculator. */
export const MAX_OFFSET_MS = 86_400_000;

/* ---------- parsing ---------- */

function fractionMs(digits: string | undefined): number {
  return digits ? Number(digits.padEnd(3, '0').slice(0, 3)) : 0;
}

/**
 * Absolute time typed by a user: "01:02:03,456", "1:02:03.4", "02:03.5" (m:ss), "62.5" or "62,5" (seconds).
 * Returns integer ms or null.
 */
export function parseClock(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  let m = /^(\d{1,3}):(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(v);
  if (m) {
    if (Number(m[2]) > 59 || Number(m[3]) > 59) return null;
    return ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + fractionMs(m[4]);
  }
  m = /^(\d{1,4}):(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(v);
  if (m) {
    if (Number(m[2]) > 59) return null;
    return (Number(m[1]) * 60 + Number(m[2])) * 1000 + fractionMs(m[3]);
  }
  m = /^(\d{1,6})(?:[.,](\d{1,3}))?$/.exec(v);
  if (m) return Number(m[1]) * 1000 + fractionMs(m[2]);
  return null;
}

/**
 * Signed offset: "2.5", "-2,5", "+0.1", "-00:00:02.500", "-1:30", "1500ms", "-2.5s". Returns ms or null.
 */
export function parseOffset(value: string): number | null {
  const v = value.trim().replace(/\u2212/g, '-');
  const m = /^([+-]?)\s*(.+)$/.exec(v);
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  let body = m[2].trim();
  let ms: number | null;
  const msMatch = /^(\d+(?:[.,]\d+)?)\s*ms$/i.exec(body);
  if (msMatch) ms = Math.round(Number(msMatch[1].replace(',', '.')));
  else {
    body = body.replace(/\s*s(ec(onds?)?)?$/i, '');
    ms = body.includes(':') ? parseClock(body) : /^\d+(?:[.,]\d+)?$/.test(body) ? Math.round(Number(body.replace(',', '.')) * 1000) : null;
  }
  if (ms === null || !Number.isSafeInteger(ms) || ms > MAX_OFFSET_MS) return null;
  return sign * ms === 0 ? 0 : sign * ms;
}

/** Plain ASCII value for writing back into an offset input ("-2.5", "0.1"). */
export function offsetInputValue(ms: number): string {
  const s = (ms / 1000).toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

/** List of timestamps separated by commas/semicolons/spaces. SRT-style "00:10:00,500" stays one value. */
export function parseClockList(value: string): number[] | null {
  const pattern = /\d+(?::\d{1,2}){1,2}(?:[.,]\d{1,3}(?![\d:]))?|\d+(?:\.\d{1,3})?/g;
  const tokens = value.match(pattern) ?? [];
  if (!tokens.length || value.replace(pattern, '').replace(/[\s,;]+/g, '') !== '') return null;
  const out: number[] = [];
  for (const token of tokens) {
    const ms = parseClock(token);
    if (ms === null) return null;
    out.push(ms);
  }
  return out;
}

/** Positive integers separated by commas/semicolons/spaces. */
export function parseIntList(value: string): number[] | null {
  const tokens = value.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length || tokens.some(x => !/^\d+$/.test(x))) return null;
  return tokens.map(Number);
}

/* ---------- formatting ---------- */

const numberFormat = (min: number, max = min) => {
  try { return new Intl.NumberFormat(locale(), { minimumFractionDigits: min, maximumFractionDigits: max }); }
  catch { return new Intl.NumberFormat('en', { minimumFractionDigits: min, maximumFractionDigits: max }); }
};

/** "2.500" (no sign). */
export function seconds(ms: number): string {
  return ui('secondsValue', { value: numberFormat(3).format(Math.abs(ms) / 1000) });
}
/** "+2.500 s" / "−2.500 s" / "0.000 s". */
export function signedSeconds(ms: number): string {
  return (ms > 0 ? '+' : ms < 0 ? '\u2212' : '') + seconds(ms);
}
/** "00:01:02.345", negative values prefixed with "−". */
export function clock(ms: number): string {
  return (ms < 0 ? '\u2212' : '') + formatTimestamp(Math.abs(ms), 'vtt');
}
/** Compact clock: "1:33:50.6" / "4:05.2". */
export function shortClock(ms: number): string {
  const neg = ms < 0;
  const tenths = Math.round(Math.abs(ms) / 100);
  const h = Math.floor(tenths / 36000), m = Math.floor(tenths / 600) % 60, s = Math.floor(tenths / 10) % 60, f = tenths % 10;
  const core = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${f}` : `${m}:${String(s).padStart(2, '0')}.${f}`;
  return (neg ? '\u2212' : '') + core;
}
/** Signed percentage, e.g. "+0.10 %" in the page locale. */
export function signedPercent(fraction: number, digits = 2): string {
  try {
    return new Intl.NumberFormat(locale(), { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'exceptZero' }).format(fraction);
  } catch { return `${fraction >= 0 ? '+' : ''}${(fraction * 100).toFixed(digits)} %`; }
}
/** Unsigned percentage, e.g. "4.3 %". */
export function percent(fraction: number, digits = 1): string {
  try { return new Intl.NumberFormat(locale(), { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Math.abs(fraction)); }
  catch { return `${(Math.abs(fraction) * 100).toFixed(digits)} %`; }
}
export function fixed(n: number, digits: number): string { return numberFormat(digits).format(n); }

/* ---------- documents & output ---------- */

export function errorMessage(error: unknown): string {
  if (error instanceof SubtitleError) return describe({ code: error.code, message: error.message, params: error.params });
  return t('error.generic', { message: error instanceof Error ? error.message : String(error) });
}

/** Parse a loaded input. Throws an Error with a localized message. */
export function loadDocument(input: LoadedInput): SubtitleDocument {
  let doc: SubtitleDocument;
  try {
    doc = parseSubtitle(input.text, { filename: input.name, format: input.format ?? undefined });
  } catch (error) {
    throw new Error(errorMessage(error), { cause: error });
  }
  if (!doc.cues.length) throw new Error(t('error.noCues'));
  return doc;
}

const SAME_FORMAT: Record<SubtitleFormat, OutputFormat> = {
  srt: 'srt', vtt: 'vtt', ass: 'ass', ssa: 'ass', sbv: 'sbv', ttml: 'ttml', dfxp: 'ttml', txt: 'srt'
};
export function resolveFormat(choice: string, source: SubtitleFormat): OutputFormat {
  return choice === 'keep' || !choice ? SAME_FORMAT[source] : choice as OutputFormat;
}

/** "movie.en.srt" -> "movie.en" */
export function fileBase(name: string): string {
  return name.replace(/\.(srt|vtt|webvtt|ass|ssa|sbv|sub|ttml|dfxp|xml|txt)$/i, '') || ui('defaultName');
}

export function outputName(source: string, format: OutputFormat, suffix = ''): string {
  return safeFilename(`${fileBase(source)}${suffix}.${extensionFor(format)}`);
}

export interface Rendered { text: string; format: OutputFormat; mime: string; loss: LossReport | null }

/** Serialize cues using the source document's metadata. Loss is analyzed when the format changes. */
export function renderCues(doc: SubtitleDocument, cues: Cue[], format: OutputFormat): Rendered {
  const next: SubtitleDocument = { ...doc, cues };
  const text = serializeSubtitle(next, format);
  const loss = SAME_FORMAT[doc.format] === format && doc.format !== 'txt' ? null : analyzeLoss(next, format);
  return { text, format, mime: mimeFor(format), loss };
}

/** Bind a <select> to a stored preference. */
export function bindPrefSelect(select: HTMLSelectElement, key: string, onChange: () => void): void {
  const stored = getPref<string>(key, select.value);
  if (Array.from(select.options).some(o => o.value === stored)) select.value = stored;
  select.addEventListener('change', () => { setPref(key, select.value); onChange(); });
}

/** Bind a radio group (by name) to a stored preference. Returns a getter. */
export function bindPrefRadios(root: ParentNode, name: string, key: string, onChange: () => void): () => string {
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${name}"]`));
  const stored = getPref<string>(key, '');
  const match = radios.find(r => r.value === stored);
  if (match) match.checked = true;
  for (const r of radios) r.addEventListener('change', () => { if (r.checked) { setPref(key, r.value); onChange(); } });
  return () => radios.find(r => r.checked)?.value ?? radios[0]?.value ?? '';
}

export function setInvalid(input: HTMLInputElement, invalid: boolean): void {
  if (invalid) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

/** Count overlapping neighbours in a start-ordered sense (cue starts before the previous one ends). */
export function countOverlaps(cues: Cue[]): number {
  let n = 0;
  for (let i = 1; i < cues.length; i++) if (cues[i].start < cues[i - 1].end) n++;
  return n;
}
