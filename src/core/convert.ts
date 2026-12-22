import type { ConvertResult, OutputFormat, ParseOptions, SerializeOptions } from './types';
import { parseSubtitle } from './parse';
import { serializeSubtitle } from './serialize';
import { analyzeLoss } from './loss';
import { message } from './messages';

/** parse + analyzeLoss + serialize. */
export function convertSubtitle(text: string, target: OutputFormat, options: ParseOptions & SerializeOptions = {}): ConvertResult {
  const document = parseSubtitle(text, options);
  const loss = analyzeLoss(document, target);
  if (options.stripFormatting && !['sbv', 'txt', 'csv'].includes(target)) {
    const n = document.cues.filter(c => /<\/?[ibu]>/i.test(c.text)).length;
    if (n && !loss.items.some(i => i.code === 'inline-formatting')) {
      loss.items.push({ code: 'inline-formatting', count: n, severity: 'warning', message: message('loss.inline-formatting', { count: n }) });
      loss.lossless = false;
    }
  }
  const output = serializeSubtitle(document, target, options);
  return { output, document, loss, diagnostics: document.diagnostics };
}
