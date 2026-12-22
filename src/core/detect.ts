import type { DetectResult, SubtitleFormat } from './types';

const EXT: Record<string, SubtitleFormat> = {
  srt: 'srt', vtt: 'vtt', webvtt: 'vtt', ass: 'ass', ssa: 'ssa', sbv: 'sbv', ttml: 'ttml', xml: 'ttml',
  dfxp: 'dfxp', txt: 'txt', text: 'txt'
};

export function extensionFormat(filename?: string): SubtitleFormat | null {
  if (!filename) return null;
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(filename.trim());
  return m ? EXT[m[1].toLowerCase()] ?? null : null;
}

const SRT_TIMING = /^\s*\d{1,9}:\d{1,2}:\d{1,2}[,.]\d{1,3}\s*-->\s*\d{1,9}:\d{1,2}:\d{1,2}[,.]\d{1,3}/;
const ANY_TIMING = /^\s*(?:\d{1,9}:)?\d{1,2}:\d{1,2}(?:[,.]\d{1,3})?\s*-{1,2}>\s*(?:\d{1,9}:)?\d{1,2}:\d{1,2}/;
const SBV_TIMING = /^\s*\d{1,9}:\d{2}:\d{2}\.\d{3},\d{1,9}:\d{2}:\d{2}\.\d{3}\s*$/;

/** Local name of the first element, skipping the XML declaration, comments, PIs and DOCTYPE. */
function firstElementName(s: string): string | null {
  let i = 0;
  for (let guard = 0; guard < 64; guard++) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s[i] !== '<') return null;
    if (s.startsWith('<?', i)) { const j = s.indexOf('?>', i + 2); if (j < 0) return null; i = j + 2; continue; }
    if (s.startsWith('<!--', i)) { const j = s.indexOf('-->', i + 4); if (j < 0) return null; i = j + 3; continue; }
    if (s.startsWith('<!', i)) {
      const gt = s.indexOf('>', i + 2), br = s.indexOf('[', i + 2);
      const j = br >= 0 && (gt < 0 || br < gt) ? s.indexOf('>', Math.max(br, s.indexOf(']', br))) : gt;
      if (j < 0) return null;
      i = j + 1;
      continue;
    }
    const m = /^<(?:[A-Za-z_][\w.-]*:)?([A-Za-z_][\w.-]*)/.exec(s.slice(i, i + 200));
    return m ? m[1] : null;
  }
  return null;
}

/** Content-first format detection; the file extension is used as a hint for ambiguous content. */
export function detectFormat(text: string, filename?: string): DetectResult {
  const hint = extensionFormat(filename);
  const head = String(text ?? '').slice(0, 65536).replace(/^\uFEFF/, '');
  const trimmed = head.replace(/^\s+/, '');
  if (!trimmed) return { format: null, confidence: 'low' };

  if (/^WEBVTT(?:[ \t\r\n]|$)/.test(trimmed)) return { format: 'vtt', confidence: 'high' };

  if (/^\[Script Info\]/im.test(head) || /^\[V4\+? Styles\]/im.test(head) || /^\[Events\]/im.test(head)) {
    const ssa = /^\[V4 Styles\]/im.test(head) || /^ScriptType:\s*v4\.00\s*$/im.test(head);
    const v4plus = /^\[V4\+ Styles\]/im.test(head) || /^ScriptType:\s*v4\.00\+/im.test(head);
    const format: SubtitleFormat = ssa && !v4plus ? 'ssa' : hint === 'ssa' && !v4plus ? 'ssa' : 'ass';
    const strong = /^\[Script Info\]/im.test(head) || /^Dialogue:/m.test(head);
    return { format, confidence: strong ? 'high' : 'medium' };
  }

  if (firstElementName(trimmed) === 'tt') {
    const dfxp = hint === 'dfxp' || /ttaf1/.test(head);
    return { format: dfxp ? 'dfxp' : 'ttml', confidence: 'high' };
  }

  const lines = head.split(/\r\n|\r|\n/, 400);
  let srtTiming = 0, anyTiming = 0, sbv = 0, numbered = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (SRT_TIMING.test(l)) {
      srtTiming++;
      if (i > 0 && /^\s*\d+\s*$/.test(lines[i - 1])) numbered++;
    } else if (ANY_TIMING.test(l)) anyTiming++;
    else if (SBV_TIMING.test(l)) sbv++;
  }
  if (srtTiming + anyTiming > 0) {
    const commas = lines.some(l => /\d,\d{3}\s*-->/.test(l));
    if (hint === 'vtt' && !commas) return { format: 'vtt', confidence: 'medium' };
    if (numbered > 0 && srtTiming >= anyTiming) return { format: 'srt', confidence: commas ? 'high' : 'medium' };
    return { format: hint === 'vtt' ? 'vtt' : 'srt', confidence: 'medium' };
  }
  if (sbv > 0) return { format: 'sbv', confidence: 'high' };
  if (hint && hint !== 'txt') return { format: 'txt', confidence: 'low' };
  return { format: 'txt', confidence: hint === 'txt' ? 'medium' : 'low' };
}
