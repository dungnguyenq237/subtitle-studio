import type { DocumentMeta, ParseOptions, SubtitleDocument, SubtitleFormat } from './types';
import { ParseContext, validateCues } from './cues';
import { subtitleError } from './messages';
import { detectFormat } from './detect';
import { parseSrt } from './formats/srt';
import { parseVtt } from './formats/vtt';
import { parseAss } from './formats/ass';
import { parseSbv } from './formats/sbv';
import { parseTtml } from './formats/ttml';
import { parseTxt } from './formats/txt';

const FORMATS: SubtitleFormat[] = ['srt', 'vtt', 'ass', 'ssa', 'sbv', 'ttml', 'dfxp', 'txt'];

/** Parse any supported format. Throws SubtitleError on unrecoverable input; non-fatal issues go to diagnostics. */
export function parseSubtitle(text: string, options: ParseOptions = {}): SubtitleDocument {
  if (typeof text !== 'string') throw subtitleError('invalid-input');
  const source = text.replace(/^\uFEFF/, '');
  if (!source.trim()) throw subtitleError('empty-input');
  let format: SubtitleFormat;
  if (options.format) {
    if (!FORMATS.includes(options.format)) throw subtitleError('unsupported-format', { format: String(options.format) });
    format = options.format;
  } else {
    format = detectFormat(source, options.filename).format ?? 'txt';
  }
  const ctx = new ParseContext(options.lenient !== false);
  const meta: DocumentMeta = {};
  let lines: number[];
  switch (format) {
    case 'srt': lines = parseSrt(source, ctx); break;
    case 'vtt': lines = parseVtt(source, ctx, meta); break;
    case 'ass': case 'ssa': lines = parseAss(source, ctx, meta, format === 'ssa'); break;
    case 'sbv': lines = parseSbv(source, ctx); break;
    case 'ttml': case 'dfxp': lines = parseTtml(source, ctx, meta); break;
    default: lines = parseTxt(source, ctx, options.txtCueDuration ?? 2000);
  }
  if (!ctx.cues.length) throw subtitleError('no-cues');
  validateCues(ctx, lines);
  if (Object.keys(ctx.dropped).length) meta.dropped = { ...ctx.dropped };
  return { format, cues: ctx.cues, meta, diagnostics: ctx.finish() };
}
