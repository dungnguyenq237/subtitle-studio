/**
 * English message templates for every code the engine emits. Mirrors src/i18n/messages/en/core.json
 * (a unit test keeps both in sync). Keys: diag.<code>, loss.<code>, repair.<kind>, quality.<kind>.
 */
import { SubtitleError, type Diagnostic, type Severity } from './types';

export const MESSAGES = {
  // Parse diagnostics and SubtitleError codes
  'diag.empty-input': 'The file is empty. Add subtitle text and try again.',
  'diag.no-cues': 'No subtitle cues were found. Check that this is a supported subtitle file.',
  'diag.too-many-cues': 'This file has more than {max} cues. Split it into smaller files first.',
  'diag.invalid-input': 'The input could not be read as text.',
  'diag.invalid-timestamp': 'Invalid timestamp "{value}".',
  'diag.unsupported-format': 'Unsupported format "{format}".',
  'diag.malformed-block': 'Line {line}: skipped a block without valid timing.',
  'diag.invalid-timing': 'Line {line}: skipped a cue with unreadable timing "{value}".',
  'diag.timestamp-repaired': 'Line {line}: read the malformed timing "{value}" as {fixed}.',
  'diag.non-positive-duration': 'Cue {cue} ends before or when it starts.',
  'diag.unordered': 'Cue {cue} starts before the previous cue.',
  'diag.overlap': 'Cue {cue} overlaps the previous cue.',
  'diag.empty-cue': 'Cue {cue} has no text.',
  'diag.missing-header': 'The WEBVTT header is missing. The file was read as WebVTT anyway.',
  'diag.missing-blank-line': 'Line {line}: a new cue starts without a blank line before it.',
  'diag.srt-coordinates': 'Line {line}: SRT position coordinates were ignored.',
  'diag.ass-dialogue': 'Line {line}: skipped a malformed Dialogue line.',
  'diag.ass-style': 'Line {line}: skipped a malformed Style line.',
  'diag.ass-no-events': 'No [Events] section was found in this ASS/SSA file.',
  'diag.doctype-ignored': 'A DOCTYPE declaration was ignored. External entities are never loaded.',
  'diag.xml-malformed': 'Line {line}: the XML is malformed ({detail}). Reading what is possible.',
  'diag.invalid-xml': 'This is not a readable TTML/DFXP document.',
  'diag.unknown-entity': 'Line {line}: unknown entity "{entity}" was kept as text.',
  'diag.invalid-time-expression': 'Skipped a paragraph with the unreadable time "{value}".',
  'diag.untimed-paragraph': 'Skipped a paragraph that has no timing.',
  'diag.txt-timestamps': 'Used the timestamps found in the text for timing.',
  'diag.txt-generated-timing': 'The text has no timing. Each paragraph was given {duration} ms.',
  'diag.more-diagnostics': '{count} more "{code}" messages were hidden.',
  'diag.invalid-drift-points': 'The reference points must use two different times and keep the same order.',
  'diag.invalid-frame-rate': 'Frame rate "{value}" is not valid. Use a value between 1 and 300.',
  'diag.negative-time': 'Cue {cue} would start before 00:00:00. Reduce the negative offset.',
  'diag.invalid-offset': 'The offset must be a finite number of milliseconds.',
  'diag.invalid-transform': 'The timing transform is not valid.',
  'diag.invalid-split': 'The split settings are not valid.',
  // Loss report items
  'loss.styling': 'Styles and fonts will be lost ({count}).',
  'loss.colors': 'Text colors will be lost ({count}).',
  'loss.positioning': 'Positioning and alignment will be lost ({count}).',
  'loss.regions': 'Regions will be lost ({count}).',
  'loss.identifiers': 'Cue identifiers will be replaced by numbers ({count}).',
  'loss.voices': 'Speaker names will be lost ({count}).',
  'loss.notes': 'Notes and comments will be lost ({count}).',
  'loss.vtt-styles': 'WebVTT STYLE blocks will be lost ({count}).',
  'loss.vtt-markup': 'WebVTT classes, language tags and ruby were simplified ({count}).',
  'loss.karaoke': 'Karaoke timing will be lost ({count}).',
  'loss.effects': 'Effects such as fades, transforms and drawings will be lost ({count}).',
  'loss.inline-formatting': 'Italic, bold and underline will be removed ({count}).',
  'loss.timing-precision': 'Times will be rounded to hundredths of a second ({count}).',
  'loss.timing': 'All timing will be removed ({count}).',
  'loss.metadata': 'File metadata will be lost ({count}).',
  // Repair issues
  'repair.missing-number': 'Cue {cue}: number missing or out of sequence.',
  'repair.duplicate-number': 'Cue {cue}: number {number} is used more than once.',
  'repair.timing-punctuation': 'Line {line}: timing punctuation can be normalized to "{fixed}".',
  'repair.extra-whitespace': 'Line {line}: extra spaces or blank lines.',
  'repair.duplicate-cue': 'Cue {cue} is an exact duplicate of the previous cue.',
  'repair.empty-cue': 'Cue {cue} has no text.',
  'repair.unordered': 'Cue {cue} starts before the previous cue.',
  'repair.malformed-timestamp': 'Line {line}: malformed timestamp "{value}".',
  'repair.overlap': 'Cue {cue} overlaps the previous cue by {ms} ms.',
  'repair.invalid-duration': 'Cue {cue} ends before or when it starts.',
  'repair.too-short': 'Cue {cue} lasts only {ms} ms.',
  'repair.too-long': 'Cue {cue} lasts {ms} ms.',
  'repair.mojibake': 'Cue {cue}: garbled characters (wrong encoding) can be repaired.',
  'repair.broken-line-breaks': 'Line {line}: broken line breaks.',
  // Quality issues
  'quality.cps': 'Cue {cue}: {value} characters per second (limit {limit}).',
  'quality.cpl': 'Cue {cue}: a line has {value} characters (limit {limit}).',
  'quality.lines': 'Cue {cue}: {value} lines (limit {limit}).',
  'quality.short': 'Cue {cue}: shown for {value} ms (minimum {limit}).',
  'quality.long': 'Cue {cue}: shown for {value} ms (maximum {limit}).',
  'quality.gap': 'Cue {cue}: only {value} ms after the previous cue (minimum {limit}).',
  'quality.overlap': 'Cue {cue} overlaps the previous cue by {value} ms.',
  'quality.empty': 'Cue {cue} has no text.',
  'quality.wpm': 'Cue {cue}: {value} words per minute (limit {limit}).',
  'quality.unordered': 'Cue {cue} starts before the previous cue.'
} as const;

export type MessageKey = keyof typeof MESSAGES;
export type Params = Record<string, string | number>;

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function message(key: MessageKey, params?: Params): string {
  return interpolate(MESSAGES[key], params);
}

export function diagnostic(code: string, severity: Severity, params?: Params, extra?: { line?: number; cueIndex?: number }): Diagnostic {
  const key = `diag.${code}` as MessageKey;
  const d: Diagnostic = { code, severity, message: key in MESSAGES ? message(key, params) : code };
  if (params) d.params = params;
  if (extra?.cueIndex !== undefined) d.cueIndex = extra.cueIndex;
  if (extra?.line !== undefined) d.line = extra.line;
  return d;
}

export function subtitleError(code: string, params?: Params, line?: number): SubtitleError {
  const key = `diag.${code}` as MessageKey;
  return new SubtitleError(code, key in MESSAGES ? message(key, params) : code, params, line);
}
