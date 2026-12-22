/** Maps generic converter options onto engine SerializeOptions. Pure (no DOM). */
import type { AssStyle, OutputFormat, SerializeOptions, SubtitleDocument } from '../../../core';
import type { Options, OptValue } from './options';

const bool = (v: OptValue | undefined, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const num = (v: OptValue | undefined, fallback: number, min: number, max: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

/** "#RRGGBB" → ASS "&H00BBGGRR" (alpha 00 = opaque). */
export function hexToAssColour(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return '&H00FFFFFF';
  return `&H00${m[3]}${m[2]}${m[1]}`.toUpperCase();
}

/** ASS fields are comma separated: a font name may not contain commas or control characters. */
export function cleanFontName(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[,\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Arial';
}

export function lineEndingOf(o: Options): '\n' | '\r\n' | undefined {
  return o.lineEnding === 'crlf' ? '\r\n' : o.lineEnding === 'lf' ? '\n' : undefined;
}

export function serializeOptionsFor(target: OutputFormat, o: Options): SerializeOptions {
  const so: SerializeOptions = {};
  const lineEnding = lineEndingOf(o);
  if (lineEnding) so.lineEnding = lineEnding;
  if (target === 'vtt' && typeof o.keepIds === 'boolean') so.keepIdentifiers = o.keepIds;
  if (target !== 'txt' && typeof o.stripFormatting === 'boolean') so.stripFormatting = o.stripFormatting;
  if (target === 'txt') {
    so.txt = {
      stripFormatting: bool(o.stripFormatting, true),
      mergeParagraphs: bool(o.mergeParagraphs, false),
      keepSpeakers: bool(o.keepSpeakers, true),
      dedupeRolling: bool(o.dedupeRolling, false),
      blankLineBetween: bool(o.blankLineBetween, false)
    };
  }
  if (target === 'ass' && 'assFont' in o) {
    const [x, y] = String(o.assResolution ?? '1920x1080').split('x').map(Number);
    so.assResolution = Number.isFinite(x) && Number.isFinite(y) && x > 0 && y > 0 ? { x, y } : { x: 1920, y: 1080 };
    const style: Partial<AssStyle> = {
      fontName: cleanFontName(String(o.assFont ?? '')),
      fontSize: num(o.assSize, 60, 8, 300),
      primaryColour: hexToAssColour(String(o.assColour ?? '#ffffff')),
      bold: bool(o.assBold, false),
      italic: bool(o.assItalic, false),
      alignment: num(o.assAlign, 2, 1, 9),
      outline: num(o.assOutline, 2, 0, 20),
      shadow: num(o.assShadow, 1, 0, 20),
      marginV: num(o.assMarginV, 40, 0, 1000)
    };
    so.assStyle = style;
  }
  return so;
}

/** Turn voices / ASS actor names into a visible "Speaker: " prefix (for formats without a voice field). */
export function withSpeakerPrefix(doc: SubtitleDocument): SubtitleDocument {
  return {
    ...doc,
    cues: doc.cues.map(cue => {
      const speaker = cue.speaker?.trim();
      if (!speaker) return cue;
      const text = cue.text.startsWith(`${speaker}:`) ? cue.text : `${speaker}: ${cue.text}`;
      return { ...cue, text, speaker: undefined };
    })
  };
}
