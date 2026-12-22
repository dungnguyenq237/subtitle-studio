/**
 * Project backup files (pure). Import is strict: unknown shapes are rejected with a reason code, only known
 * fields are copied, sizes and counts are capped, and cue ids are regenerated.
 */
import type { AssStyle, Cue, DocumentMeta, SubtitleFormat } from '../../core';
import { newId, sortByStart } from './ops';
import { MAX_TIME } from './time';
import type { PreviewSettings, ProjectSettings } from './types';

export const BACKUP_APP = 'subtitle-studio';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
export const MAX_CUES = 20_000;
const MAX_TEXT = 10_000;
const MAX_FIELD = 2_000;
const MAX_NAME = 200;
const FORMATS: SubtitleFormat[] = ['srt', 'vtt', 'ass', 'ssa', 'sbv', 'ttml', 'dfxp', 'txt'];
export const EXPORT_FORMATS = ['srt', 'vtt', 'ass', 'sbv', 'ttml', 'txt'] as const;

export interface Backup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  name: string;
  format: SubtitleFormat;
  sourceName?: string;
  exportedAt: string;
  cues: Cue[];
  meta: DocumentMeta;
  settings: ProjectSettings;
}

export interface ValidBackup { name: string; format: SubtitleFormat; sourceName?: string; cues: Cue[]; meta: DocumentMeta; settings: ProjectSettings }
export type BackupError = { code: string; params?: Record<string, string | number> };
export type BackupResult = { ok: true; value: ValidBackup } | { ok: false; error: BackupError };

export function buildBackup(input: ValidBackup, exportedAt = new Date()): Backup {
  return {
    app: BACKUP_APP, version: BACKUP_VERSION, name: input.name, format: input.format,
    ...(input.sourceName ? { sourceName: input.sourceName } : {}),
    exportedAt: exportedAt.toISOString(),
    // Internal ids are not part of the file format; they are regenerated on import.
    cues: input.cues.map(({ id: _id, ...rest }) => rest as Cue),
    meta: input.meta, settings: input.settings
  };
}

class Invalid extends Error {
  constructor(readonly detail: BackupError) { super(detail.code); }
}
const fail = (code: string, params?: Record<string, string | number>): never => { throw new Invalid({ code, params }); };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number, where: string): string => {
  if (typeof v !== 'string' || v.length > max) fail('field', { field: where });
  return v as string;
};
const optStr = (v: unknown, max: number, where: string): string | undefined => (v === undefined ? undefined : str(v, max, where));
const num = (v: unknown, where: string, min = -1e9, max = 1e9): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail('field', { field: where });
  return v as number;
};
const optNum = (v: unknown, where: string, min?: number, max?: number): number | undefined => (v === undefined ? undefined : num(v, where, min, max));
const strList = (v: unknown, where: string): string[] | undefined => {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > 1000) fail('field', { field: where });
  return (v as unknown[]).map((s, i) => str(s, 100_000, `${where}[${i}]`));
};

function cueFrom(raw: unknown, i: number): Cue {
  const n = i + 1;
  if (!isObject(raw)) return fail('cue', { number: n });
  const start = raw.start, end = raw.end;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return fail('cueTime', { number: n });
  if ((start as number) < 0 || (end as number) < (start as number) || (end as number) > MAX_TIME) return fail('cueTime', { number: n });
  if (typeof raw.text !== 'string') return fail('cueText', { number: n });
  if (raw.text.length > MAX_TEXT) return fail('cueText', { number: n });
  if (raw.id !== undefined && typeof raw.id !== 'string') return fail('cue', { number: n });
  const cue: Cue = { id: newId(), start: start as number, end: end as number, text: raw.text };
  const where = `cues[${i}]`;
  for (const key of ['identifier', 'settings', 'speaker', 'style', 'region'] as const) {
    const value = optStr(raw[key], MAX_FIELD, `${where}.${key}`);
    if (value !== undefined) cue[key] = value;
  }
  if (raw.ass !== undefined) {
    if (!isObject(raw.ass)) return fail('field', { field: `${where}.ass` });
    const a = raw.ass;
    const ass: NonNullable<Cue['ass']> = {};
    for (const key of ['layer', 'marginL', 'marginR', 'marginV'] as const) {
      const value = optNum(a[key], `${where}.ass.${key}`, 0, 100_000);
      if (value !== undefined) ass[key] = Math.round(value);
    }
    const effect = optStr(a.effect, MAX_FIELD, `${where}.ass.effect`);
    if (effect !== undefined) ass.effect = effect;
    const rawText = optStr(a.rawText, MAX_TEXT, `${where}.ass.rawText`);
    if (rawText !== undefined) ass.rawText = rawText;
    cue.ass = ass;
  }
  return cue;
}

function assStyleFrom(raw: unknown, i: number): AssStyle {
  const w = `meta.ass.styles[${i}]`;
  if (!isObject(raw)) return fail('field', { field: w });
  const bool = (v: unknown, k: string) => { if (typeof v !== 'boolean') fail('field', { field: `${w}.${k}` }); return v as boolean; };
  const style: AssStyle = {
    name: str(raw.name, 200, `${w}.name`),
    fontName: str(raw.fontName, 200, `${w}.fontName`),
    fontSize: num(raw.fontSize, `${w}.fontSize`, 0, 10_000),
    primaryColour: str(raw.primaryColour, 40, `${w}.primaryColour`),
    backColour: str(raw.backColour, 40, `${w}.backColour`),
    bold: bool(raw.bold, 'bold'),
    italic: bool(raw.italic, 'italic'),
    outline: num(raw.outline, `${w}.outline`, 0, 1000),
    shadow: num(raw.shadow, `${w}.shadow`, 0, 1000),
    alignment: num(raw.alignment, `${w}.alignment`, 1, 11),
    marginL: num(raw.marginL, `${w}.marginL`, 0, 100_000),
    marginR: num(raw.marginR, `${w}.marginR`, 0, 100_000),
    marginV: num(raw.marginV, `${w}.marginV`, 0, 100_000)
  };
  const secondary = optStr(raw.secondaryColour, 40, `${w}.secondaryColour`); if (secondary !== undefined) style.secondaryColour = secondary;
  const outline = optStr(raw.outlineColour, 40, `${w}.outlineColour`); if (outline !== undefined) style.outlineColour = outline;
  if (raw.underline !== undefined) style.underline = bool(raw.underline, 'underline');
  const line = optStr(raw.raw, MAX_FIELD, `${w}.raw`); if (line !== undefined) style.raw = line;
  return style;
}

function metaFrom(raw: unknown): DocumentMeta {
  if (raw === undefined) return {};
  if (!isObject(raw)) return fail('field', { field: 'meta' });
  const meta: DocumentMeta = {};
  const title = optStr(raw.title, 1000, 'meta.title'); if (title !== undefined) meta.title = title;
  if (raw.vtt !== undefined) {
    if (!isObject(raw.vtt)) return fail('field', { field: 'meta.vtt' });
    meta.vtt = {
      header: optStr(raw.vtt.header, 10_000, 'meta.vtt.header'),
      notes: strList(raw.vtt.notes, 'meta.vtt.notes'),
      styles: strList(raw.vtt.styles, 'meta.vtt.styles'),
      regions: strList(raw.vtt.regions, 'meta.vtt.regions')
    };
  }
  if (raw.ass !== undefined) {
    const a = raw.ass;
    if (!isObject(a) || !isObject(a.scriptInfo) || !Array.isArray(a.styles) || a.styles.length > 1000) return fail('field', { field: 'meta.ass' });
    const scriptInfo: Record<string, string> = {};
    for (const [k, v] of Object.entries(a.scriptInfo)) scriptInfo[str(k, 200, 'meta.ass.scriptInfo')] = str(v, MAX_FIELD, `meta.ass.scriptInfo.${k}`);
    meta.ass = { scriptInfo, styles: a.styles.map(assStyleFrom), extraSections: optStr(a.extraSections, 1_000_000, 'meta.ass.extraSections') };
  }
  if (raw.ttml !== undefined) {
    if (!isObject(raw.ttml)) return fail('field', { field: 'meta.ttml' });
    meta.ttml = {
      lang: optStr(raw.ttml.lang, 50, 'meta.ttml.lang'),
      frameRate: optNum(raw.ttml.frameRate, 'meta.ttml.frameRate', 0, 1000),
      tickRate: optNum(raw.ttml.tickRate, 'meta.ttml.tickRate', 0, 1e9)
    };
  }
  return meta;
}

export function previewFrom(raw: unknown): PreviewSettings | undefined {
  if (raw === undefined) return undefined;
  if (!isObject(raw)) return fail('field', { field: 'settings.preview' });
  const { size, color, background, position, margin, effect } = raw;
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return fail('field', { field: 'settings.preview.color' });
  if (position !== 'bottom' && position !== 'top') return fail('field', { field: 'settings.preview.position' });
  if (effect !== 'box' && effect !== 'outline' && effect !== 'shadow') return fail('field', { field: 'settings.preview.effect' });
  return {
    size: num(size, 'settings.preview.size', 50, 200), color, background: num(background, 'settings.preview.background', 0, 100),
    position, margin: num(margin, 'settings.preview.margin', 0, 20), effect
  };
}

function settingsFrom(raw: unknown): ProjectSettings {
  if (raw === undefined) return {};
  if (!isObject(raw)) return fail('field', { field: 'settings' });
  const settings: ProjectSettings = {};
  const preview = previewFrom(raw.preview); if (preview) settings.preview = preview;
  if (raw.autosave !== undefined) { if (typeof raw.autosave !== 'boolean') fail('field', { field: 'settings.autosave' }); settings.autosave = raw.autosave as boolean; }
  if (raw.exportFormat !== undefined) {
    if (typeof raw.exportFormat !== 'string' || !(EXPORT_FORMATS as readonly string[]).includes(raw.exportFormat)) fail('field', { field: 'settings.exportFormat' });
    settings.exportFormat = raw.exportFormat as string;
  }
  return settings;
}

/** Validate parsed JSON. */
export function validateBackup(value: unknown): BackupResult {
  try {
    if (!isObject(value) || value.app !== BACKUP_APP) return fail('app');
    if (value.version !== BACKUP_VERSION) return fail('version', { version: String(value.version) });
    if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > MAX_NAME) return fail('name');
    if (!Array.isArray(value.cues)) return fail('cues');
    if (value.cues.length > MAX_CUES) return fail('tooMany', { max: MAX_CUES });
    const format = value.format === undefined ? 'srt' : value.format;
    if (typeof format !== 'string' || !(FORMATS as string[]).includes(format)) return fail('field', { field: 'format' });
    const cues = sortByStart(value.cues.map(cueFrom));
    return {
      ok: true,
      value: {
        name: value.name.trim(), format: format as SubtitleFormat,
        sourceName: optStr(value.sourceName, 300, 'sourceName'),
        cues, meta: metaFrom(value.meta), settings: settingsFrom(value.settings)
      }
    };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.detail };
    return { ok: false, error: { code: 'field', params: { field: '?' } } };
  }
}

/** Parse + validate backup file text. */
export function parseBackup(text: string): BackupResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: { code: 'tooLarge' } };
  let value: unknown;
  try { value = JSON.parse(text); } catch { return { ok: false, error: { code: 'json' } }; }
  return validateBackup(value);
}
