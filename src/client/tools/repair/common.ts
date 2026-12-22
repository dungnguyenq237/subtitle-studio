/** Small helpers shared by the repair & analysis tool entries. */
import type { OutputFormat, SubtitleFormat } from '../../../core';
import { downloadText } from '../../lib/download';
import { describe, t } from '../../lib/i18n';

export const OUTPUT_FORMATS: OutputFormat[] = ['srt', 'vtt', 'ass', 'sbv', 'ttml', 'txt', 'csv', 'json'];

/** "movie.en.srt" → { stem: "movie.en", ext: "srt" } */
export function splitName(name: string): { stem: string; ext: string } {
  const match = /^(.*?)(?:\.([a-z0-9]{1,8}))?$/i.exec(name.trim());
  const stem = match?.[1] || name;
  return { stem, ext: (match?.[2] ?? '').toLowerCase() };
}

/** Output format to use when writing a document of the given source format back to disk. */
export function writableFormat(format: SubtitleFormat | null | undefined): OutputFormat {
  if (format === 'ssa') return 'ass';
  if (format === 'dfxp') return 'ttml';
  return format && (OUTPUT_FORMATS as string[]).includes(format) ? format as OutputFormat : 'srt';
}

export function downloadJson(filename: string, data: unknown): void {
  downloadText(filename, JSON.stringify(data, null, 2) + '\n', 'application/json');
}

/** Localized message for an engine SubtitleError or unexpected exception. */
export function errorText(error: unknown): string {
  const e = error as { code?: unknown; message?: unknown; params?: Record<string, string | number> };
  if (typeof e?.code === 'string') return describe({ code: e.code, message: String(e.message ?? e.code), params: e.params });
  return t('error.generic', { message: error instanceof Error ? error.message : String(error) });
}

/** "1, 4, 9 +12" style list of one-based cue numbers. */
export function numberList(numbers: number[], max = 12): string {
  const unique = [...new Set(numbers)].sort((x, y) => x - y);
  const shown = unique.slice(0, max).join(', ');
  return unique.length > max ? `${shown} +${unique.length - max}` : shown;
}

export const isoNow = (): string => new Date().toISOString();
