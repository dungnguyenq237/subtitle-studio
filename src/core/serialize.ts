import type { Cue, OutputFormat, SerializeOptions, SubtitleDocument, SubtitleFormat } from './types';
import { serializeSrt } from './formats/srt';
import { serializeVtt } from './formats/vtt';
import { serializeAss } from './formats/ass';
import { serializeSbv } from './formats/sbv';
import { serializeTtml } from './formats/ttml';
import { cuesToPlainText } from './text';
import { csvCell } from './files';
import { stripMarkup } from './markup';
import { formatTimestamp } from './time';

const OUTPUTS: OutputFormat[] = ['srt', 'vtt', 'ass', 'sbv', 'ttml', 'txt', 'csv', 'json'];

function serializeCsv(cues: Cue[]): string {
  const speaker = cues.some(c => c.speaker);
  const rows = [['index', 'start', 'end', 'duration_ms', 'text', ...(speaker ? ['speaker'] : [])].join(',')];
  cues.forEach((c, i) => {
    const text = stripMarkup(c.text);
    const cells = [String(i + 1), formatTimestamp(c.start, 'vtt'), formatTimestamp(c.end, 'vtt'), String(Math.max(0, c.end - c.start)), csvCell(text)];
    if (speaker) cells.push(csvCell(c.speaker ?? ''));
    rows.push(cells.join(','));
  });
  return rows.join('\n') + '\n';
}

function serializeJson(cues: Cue[], format: SubtitleFormat | null, options: SerializeOptions): string {
  const data = {
    format,
    cues: cues.map((c, i) => {
      const o: Record<string, string | number> = {
        index: i + 1, start: c.start, end: c.end,
        startTime: formatTimestamp(c.start, 'vtt'), endTime: formatTimestamp(c.end, 'vtt'),
        text: options.stripFormatting ? stripMarkup(c.text) : c.text
      };
      if (c.identifier) o.identifier = c.identifier;
      if (c.speaker) o.speaker = c.speaker;
      return o;
    })
  };
  return JSON.stringify(data, null, options.pretty === false ? undefined : 2) + '\n';
}

/** Serialize a document (or bare cues) to any output format. Never throws on valid cues. */
export function serializeSubtitle(doc: SubtitleDocument | Cue[], format: OutputFormat, options: SerializeOptions = {}): string {
  const isDoc = !Array.isArray(doc);
  const cues = isDoc ? doc.cues : doc;
  const meta = isDoc ? doc.meta : undefined;
  let out: string;
  switch (format) {
    case 'srt': out = serializeSrt(cues, options); break;
    case 'vtt': out = serializeVtt(cues, isDoc && doc.format === 'vtt' ? meta : undefined, options); break;
    case 'ass': out = serializeAss(cues, meta?.ass ? meta : { title: meta?.title }, options); break;
    case 'sbv': out = serializeSbv(cues, options); break;
    case 'ttml': out = serializeTtml(cues, meta, options); break;
    case 'txt': out = cuesToPlainText(cues, { ...options.txt, stripFormatting: true }); break;
    case 'csv': out = serializeCsv(cues); break;
    case 'json': out = serializeJson(cues, isDoc ? doc.format : null, options); break;
    default: throw new TypeError(`Unsupported output format: ${String(format)}`);
  }
  return options.lineEnding === '\r\n' ? out.replace(/\n/g, '\r\n') : out;
}

/** File extension for an output format. */
export function extensionFor(format: OutputFormat): string {
  return OUTPUTS.includes(format) ? format : 'txt';
}

const MIME: Record<OutputFormat, string> = {
  srt: 'application/x-subrip', vtt: 'text/vtt', ass: 'text/x-ssa', sbv: 'text/plain', ttml: 'application/ttml+xml',
  txt: 'text/plain', csv: 'text/csv', json: 'application/json'
};
export function mimeFor(format: OutputFormat): string {
  return MIME[format] ?? 'text/plain';
}

/** Which output formats are sensible for a given input format (capability matrix). */
export function compatibleOutputs(from: SubtitleFormat): OutputFormat[] {
  switch (from) {
    case 'srt': return ['vtt', 'ass', 'sbv', 'ttml', 'txt', 'csv', 'json', 'srt'];
    case 'vtt': return ['srt', 'ass', 'sbv', 'ttml', 'txt', 'csv', 'json', 'vtt'];
    case 'ass': case 'ssa': return ['srt', 'vtt', 'sbv', 'ttml', 'txt', 'csv', 'json', 'ass'];
    case 'sbv': return ['srt', 'vtt', 'ass', 'ttml', 'txt', 'csv', 'json', 'sbv'];
    case 'ttml': case 'dfxp': return ['srt', 'vtt', 'ass', 'sbv', 'txt', 'csv', 'json', 'ttml'];
    case 'txt': return ['srt', 'vtt', 'ass', 'sbv', 'ttml', 'csv', 'json', 'txt'];
    default: return [...OUTPUTS];
  }
}

export { OUTPUTS };
