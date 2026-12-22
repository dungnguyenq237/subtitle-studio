import type { AssStyle, Cue, DocumentMeta, SerializeOptions } from '../types';
import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { assToCueText, cueTextToAss, stripMarkup } from '../markup';
import { formatTimestamp } from '../time';
import { readTime, toLines } from './common';

export const STYLE_FORMAT = 'Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding';
export const EVENT_FORMAT = 'Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text';
const SSA_EVENT_FORMAT = 'Marked, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text';
const SSA_STYLE_FORMAT = 'Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, AlphaLevel, Encoding';

const norm = (s: string) => s.split(',').map(x => x.trim().toLowerCase()).join(',');

/** Split "a,b,c,text,with,commas" into exactly `count` fields (the last keeps its commas). */
function splitFields(value: string, count: number): string[] {
  const out: string[] = [];
  let rest = value;
  for (let k = 0; k < count - 1; k++) {
    const idx = rest.indexOf(',');
    if (idx < 0) return [];
    out.push(rest.slice(0, idx));
    rest = rest.slice(idx + 1);
  }
  out.push(rest);
  return out;
}

/** Accepts &HAABBGGRR, &HBBGGRR, #RRGGBB, #RRGGBBAA (CSS alpha) and SSA decimal; returns &HAABBGGRR. */
export function normalizeAssColour(value: string | undefined, fallback: string): string {
  const v = (value ?? '').trim();
  let m = /^#([0-9A-Fa-f]{6})([0-9A-Fa-f]{2})?$/.exec(v);
  if (m) {
    const rr = m[1].slice(0, 2), gg = m[1].slice(2, 4), bb = m[1].slice(4, 6);
    const aa = m[2] ? (255 - parseInt(m[2], 16)).toString(16).padStart(2, '0') : '00';
    return `&H${aa}${bb}${gg}${rr}`.toUpperCase();
  }
  m = /^&H([0-9A-Fa-f]{1,8})&?$/i.exec(v);
  if (m) return `&H${m[1].padStart(8, '0').toUpperCase()}`;
  if (/^-?\d{1,10}$/.test(v)) {
    const n = Number(v) >>> 0;
    return `&H${n.toString(16).padStart(8, '0').toUpperCase()}`;
  }
  return fallback;
}

const SSA_ALIGN: Record<number, number> = { 1: 1, 2: 2, 3: 3, 5: 7, 6: 8, 7: 9, 9: 4, 10: 5, 11: 6 };
const num = (v: string | undefined, d: number) => { const n = Number((v ?? '').trim()); return Number.isFinite(n) ? n : d; };
const flag = (v: string | undefined) => { const n = Number((v ?? '').trim()); return Number.isFinite(n) && n !== 0; };

function parseStyle(fields: string[], format: string[], ssa: boolean, rawLine: string, standard: boolean): AssStyle | null {
  const get = (k: string) => { const i = format.indexOf(k); return i >= 0 ? fields[i] : undefined; };
  const name = get('name')?.trim();
  if (!name) return null;
  const align = Math.round(num(get('alignment'), 2));
  const style: AssStyle = {
    name,
    fontName: get('fontname')?.trim() || 'Arial',
    fontSize: num(get('fontsize'), 20),
    primaryColour: normalizeAssColour(get('primarycolour'), '&H00FFFFFF'),
    secondaryColour: normalizeAssColour(get('secondarycolour'), '&H000000FF'),
    outlineColour: normalizeAssColour(get('outlinecolour') ?? get('tertiarycolour'), '&H00000000'),
    backColour: normalizeAssColour(get('backcolour'), '&H00000000'),
    bold: flag(get('bold')),
    italic: flag(get('italic')),
    underline: flag(get('underline')),
    outline: num(get('outline'), 2),
    shadow: num(get('shadow'), 0),
    alignment: ssa ? SSA_ALIGN[align] ?? 2 : align >= 1 && align <= 9 ? align : 2,
    marginL: Math.round(num(get('marginl'), 10)),
    marginR: Math.round(num(get('marginr'), 10)),
    marginV: Math.round(num(get('marginv'), 10))
  };
  if (standard) style.raw = rawLine;
  return style;
}

/** Parse ASS (v4.00+) and SSA (v4.00). Returns source line per cue. */
export function parseAss(text: string, ctx: ParseContext, meta: DocumentMeta, ssa: boolean): number[] {
  const lines = toLines(text);
  const scriptInfo: Record<string, string> = {};
  const styles: AssStyle[] = [];
  const comments: string[] = [];
  const extra: string[] = [];
  const cueLines: number[] = [];
  let section = '';
  let styleFormat = norm(ssa ? SSA_STYLE_FORMAT : STYLE_FORMAT).split(',');
  let eventFormat = norm(ssa ? SSA_EVENT_FORMAT : EVENT_FORMAT).split(',');
  let sawEvents = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const sec = /^\[(.+)\]$/.exec(trimmed);
    if (sec) {
      section = sec[1].trim().toLowerCase();
      if (section === 'events') sawEvents = true;
      if (!['script info', 'v4+ styles', 'v4 styles', 'events'].includes(section)) extra.push(trimmed);
      continue;
    }
    if (!trimmed) { if (extra.length && !['script info', 'v4+ styles', 'v4 styles', 'events', ''].includes(section)) extra.push(''); continue; }
    if (section === 'script info') {
      if (trimmed.startsWith(';') || trimmed.startsWith('!:')) continue;
      const idx = trimmed.indexOf(':');
      if (idx > 0) scriptInfo[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
      continue;
    }
    if (section === 'v4+ styles' || section === 'v4 styles') {
      const idx = trimmed.indexOf(':');
      if (idx < 0) continue;
      const key = trimmed.slice(0, idx).trim().toLowerCase();
      const value = trimmed.slice(idx + 1);
      if (key === 'format') styleFormat = norm(value).split(',');
      else if (key === 'style') {
        const fields = splitFields(value.trim(), styleFormat.length);
        const style = fields.length ? parseStyle(fields, styleFormat, section === 'v4 styles', trimmed, styleFormat.join(',') === norm(STYLE_FORMAT)) : null;
        if (style) styles.push(style);
        else ctx.note('ass-style', 'warning', { line: i + 1 }, { line: i + 1 });
      }
      continue;
    }
    if (section === 'events') {
      const idx = trimmed.indexOf(':');
      if (idx < 0) continue;
      const key = trimmed.slice(0, idx).trim().toLowerCase();
      const value = trimmed.slice(idx + 1).replace(/^ /, '');
      if (key === 'format') { eventFormat = norm(value).split(','); continue; }
      if (key === 'comment') { comments.push(trimmed); continue; }
      if (key !== 'dialogue') continue;
      const fields = splitFields(value, eventFormat.length);
      const get = (k: string) => { const f = eventFormat.indexOf(k); return f >= 0 ? fields[f] : undefined; };
      const startRaw = get('start'), endRaw = get('end'), raw = get('text');
      const start = startRaw !== undefined ? readTime(startRaw, ctx, i + 1) : null;
      const end = endRaw !== undefined ? readTime(endRaw, ctx, i + 1) : null;
      if (!fields.length || start === null || end === null || raw === undefined) {
        ctx.problem('ass-dialogue', { line: i + 1 }, { line: i + 1 });
        continue;
      }
      const cue: Cue = { id: createCueId(), start, end, text: assToCueText(raw).text };
      const style = get('style')?.trim();
      if (style) cue.style = style.replace(/^\*/, '');
      const name = get('name')?.trim();
      if (name) cue.speaker = name;
      const ass: NonNullable<Cue['ass']> = { rawText: raw };
      const layer = get('layer');
      if (layer !== undefined && layer.trim() !== '') ass.layer = Math.round(num(layer, 0));
      for (const [k, f] of [['marginL', 'marginl'], ['marginR', 'marginr'], ['marginV', 'marginv']] as const) {
        const v = get(f);
        if (v !== undefined && v.trim() !== '' && num(v, 0) !== 0) ass[k] = Math.round(num(v, 0));
      }
      const effect = get('effect')?.trim();
      if (effect) ass.effect = effect;
      cue.ass = ass;
      ctx.add(cue);
      cueLines.push(i + 1);
      continue;
    }
    if (extra.length) extra.push(line);
  }
  if (!sawEvents) ctx.note('ass-no-events', 'warning');
  meta.ass = { scriptInfo, styles };
  if (comments.length) meta.ass.comments = comments;
  const extraText = extra.join('\n').trim();
  if (extraText) meta.ass.extraSections = extraText;
  if (scriptInfo.Title) meta.title = scriptInfo.Title;
  return cueLines;
}

/* ---------- serialization ---------- */
const clean = (s: string) => s.replace(/[\r\n,]/g, ' ').trim();
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const clamp = (v: unknown, lo: number, hi: number, d: number) =>
  (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);

export function defaultAssStyle(res: { x: number; y: number }): AssStyle {
  return {
    name: 'Default', fontName: 'Arial', fontSize: Math.max(8, Math.round(res.y * 0.05)),
    primaryColour: '&H00FFFFFF', secondaryColour: '&H000000FF', outlineColour: '&H00000000', backColour: '&H80000000',
    bold: false, italic: false, underline: false,
    outline: Math.max(1, Math.round(res.y / 360)), shadow: Math.max(0, Math.round(res.y / 1080)), alignment: 2,
    marginL: Math.round(res.x / 48), marginR: Math.round(res.x / 48), marginV: Math.round(res.y / 27)
  };
}

/** Apply validated overrides to a style (invalid values are ignored). */
export function applyAssStyle(base: AssStyle, o: Partial<AssStyle> | undefined): AssStyle {
  if (!o) return base;
  const s: AssStyle = { ...base };
  delete s.raw;
  if (typeof o.fontName === 'string' && clean(o.fontName)) s.fontName = clean(o.fontName).slice(0, 100);
  s.fontSize = clamp(o.fontSize, 1, 1000, s.fontSize);
  if (o.primaryColour) s.primaryColour = normalizeAssColour(o.primaryColour, s.primaryColour);
  if (o.secondaryColour) s.secondaryColour = normalizeAssColour(o.secondaryColour, s.secondaryColour ?? '&H000000FF');
  if (o.outlineColour) s.outlineColour = normalizeAssColour(o.outlineColour, s.outlineColour ?? '&H00000000');
  if (o.backColour) s.backColour = normalizeAssColour(o.backColour, s.backColour);
  if (typeof o.bold === 'boolean') s.bold = o.bold;
  if (typeof o.italic === 'boolean') s.italic = o.italic;
  if (typeof o.underline === 'boolean') s.underline = o.underline;
  s.outline = clamp(o.outline, 0, 100, s.outline);
  s.shadow = clamp(o.shadow, 0, 100, s.shadow);
  const a = clamp(o.alignment, 1, 9, s.alignment);
  s.alignment = Number.isInteger(a) ? a : s.alignment;
  s.marginL = Math.round(clamp(o.marginL, 0, 10000, s.marginL));
  s.marginR = Math.round(clamp(o.marginR, 0, 10000, s.marginR));
  s.marginV = Math.round(clamp(o.marginV, 0, 10000, s.marginV));
  return s;
}

function styleLine(s: AssStyle): string {
  if (s.raw && /^Style:/i.test(s.raw) && !/[\r\n]/.test(s.raw)) return s.raw;
  const b = (v: boolean | undefined) => (v ? '-1' : '0');
  return `Style: ${clean(s.name) || 'Default'},${clean(s.fontName) || 'Arial'},${fmtNum(s.fontSize)},` +
    `${normalizeAssColour(s.primaryColour, '&H00FFFFFF')},${normalizeAssColour(s.secondaryColour, '&H000000FF')},` +
    `${normalizeAssColour(s.outlineColour, '&H00000000')},${normalizeAssColour(s.backColour, '&H00000000')},` +
    `${b(s.bold)},${b(s.italic)},${b(s.underline)},0,100,100,0,0,1,${fmtNum(s.outline)},${fmtNum(s.shadow)},` +
    `${Math.min(9, Math.max(1, Math.round(s.alignment) || 2))},${Math.round(s.marginL) || 0},${Math.round(s.marginR) || 0},${Math.round(s.marginV) || 0},1`;
}

export function serializeAss(cues: Cue[], meta: DocumentMeta | undefined, options: SerializeOptions = {}): string {
  const src = meta?.ass;
  const info: Record<string, string> = {};
  const resInfo = { x: Number(src?.scriptInfo.PlayResX), y: Number(src?.scriptInfo.PlayResY) };
  const res = options.assResolution && options.assResolution.x > 0 && options.assResolution.y > 0
    ? { x: Math.round(options.assResolution.x), y: Math.round(options.assResolution.y) }
    : resInfo.x > 0 && resInfo.y > 0 ? resInfo : { x: 1920, y: 1080 };
  if (src) Object.assign(info, src.scriptInfo);
  else {
    info.Title = meta?.title ?? 'Subtitle Studio export';
    info.WrapStyle = '0';
    info.ScaledBorderAndShadow = 'yes';
    info['YCbCr Matrix'] = 'None';
  }
  info.ScriptType = 'v4.00+';
  info.PlayResX = String(res.x);
  info.PlayResY = String(res.y);
  info.WrapStyle ??= '0';
  info.ScaledBorderAndShadow ??= 'yes';

  const styles = (src?.styles ?? []).map(s => ({ ...s }));
  let def = styles.findIndex(s => s.name === 'Default');
  if (def < 0) { styles.unshift(defaultAssStyle(res)); def = 0; }
  styles[def] = applyAssStyle(styles[def], options.assStyle);
  const names = new Set(styles.map(s => clean(s.name)));

  const out: string[] = ['[Script Info]', '; Script generated by Subtitle Studio'];
  for (const [k, v] of Object.entries(info)) {
    const key = k.replace(/[\r\n:[\]]/g, ' ').trim();
    if (key) out.push(`${key}: ${String(v).replace(/[\r\n]/g, ' ')}`);
  }
  out.push('', '[V4+ Styles]', `Format: ${STYLE_FORMAT}`, ...styles.map(styleLine), '', '[Events]', `Format: ${EVENT_FORMAT}`);
  for (const c of cues) {
    const raw = c.ass?.rawText;
    let text: string;
    if (raw !== undefined && !/[\r\n]/.test(raw) && !options.stripFormatting && assToCueText(raw).text === c.text) text = raw;
    else text = cueTextToAss(options.stripFormatting ? stripMarkup(c.text) : c.text);
    const style = c.style && names.has(clean(c.style)) ? clean(c.style) : 'Default';
    const a = c.ass ?? {};
    const m = (v: number | undefined) => String(Math.max(0, Math.round(v ?? 0)) || 0);
    out.push(`Dialogue: ${Math.max(0, Math.round(a.layer ?? 0)) || 0},${formatTimestamp(c.start, 'ass')},${formatTimestamp(c.end, 'ass')},` +
      `${style},${clean(c.speaker ?? '')},${m(a.marginL)},${m(a.marginR)},${m(a.marginV)},${clean(a.effect ?? '')},${text}`);
  }
  for (const line of src?.comments ?? []) if (!/[\r\n]/.test(line)) out.push(line);
  if (src?.extraSections) out.push('', src.extraSections.replace(/\r\n?/g, '\n'));
  return out.join('\n') + '\n';
}
