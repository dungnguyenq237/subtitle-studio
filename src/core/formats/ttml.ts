import type { Cue, DocumentMeta, SerializeOptions } from '../types';
import type { ParseContext } from '../cues';
import { createCueId } from '../ids';
import { subtitleError } from '../messages';
import { escapeXml, inlineTokens, renderTokens, stripMarkup, cssHex } from '../markup';
import { formatTimestamp } from '../time';
import { parseXml, attr, type XmlElement } from './xml';

interface Rates { frameRate: number; effectiveFrameRate: number; subFrameRate: number; tickRate: number }

/** TTML time expression → ms (clock time, clock time with frames, offset time h/m/s/ms/f/t). */
export function parseTimeExpression(value: string, rates: Rates): number | null {
  const v = value.trim();
  let m = /^(\d{1,9}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(v);
  let ms: number | null = null;
  if (m) {
    if (Number(m[2]) >= 60 || Number(m[3]) >= 60) return null;
    ms = ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + (m[4] ? Math.round(Number('0.' + m[4]) * 1000) : 0);
  } else if ((m = /^(\d{1,9}):(\d{2}):(\d{2}):(\d{1,6})(?:\.(\d{1,6}))?$/.exec(v))) {
    if (Number(m[2]) >= 60 || Number(m[3]) >= 60) return null;
    const frames = Number(m[4]) + (m[5] ? Number(m[5]) / rates.subFrameRate : 0);
    ms = ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Math.round(frames * 1000 / rates.effectiveFrameRate);
  } else if ((m = /^(\d{1,12}(?:\.\d{1,9})?)(h|ms|m|s|f|t)$/.exec(v))) {
    const x = Number(m[1]);
    const unit = m[2];
    const f = unit === 'h' ? 3600000 : unit === 'm' ? 60000 : unit === 's' ? 1000 : unit === 'ms' ? 1
      : unit === 'f' ? 1000 / rates.effectiveFrameRate : 1000 / rates.tickRate;
    ms = Math.round(x * f);
  }
  return ms !== null && Number.isSafeInteger(ms) ? ms : null;
}

interface Props { i?: boolean; b?: boolean; u?: boolean }
const COLOR_PROPS = new Set(['color', 'backgroundColor', 'textOutline']);
const POSITION_PROPS = new Set(['textAlign', 'displayAlign', 'origin', 'extent', 'position', 'writingMode', 'direction', 'padding']);

export function parseTtml(text: string, ctx: ParseContext, meta: DocumentMeta): number[] {
  const root = parseXml(text, d => {
    if (d.code === 'unknown-entity') ctx.note('unknown-entity', 'warning', { line: d.line, entity: d.entity ?? '' }, { line: d.line });
    else if (d.code === 'doctype-ignored') ctx.note('doctype-ignored', 'warning', { line: d.line }, { line: d.line });
    else ctx.problem('xml-malformed', { line: d.line, detail: d.detail ?? '' }, { line: d.line });
  });
  if (!root || root.local !== 'tt') throw subtitleError('invalid-xml');
  const frameRate = Number(attr(root, 'frameRate')) || 0;
  const mult = (attr(root, 'frameRateMultiplier') ?? '').trim().split(/\s+/).map(Number);
  const multiplier = mult.length === 2 && mult[0] > 0 && mult[1] > 0 ? mult[0] / mult[1] : 1;
  const subFrameRate = Number(attr(root, 'subFrameRate')) || 1;
  const tickRateAttr = Number(attr(root, 'tickRate')) || 0;
  const rates: Rates = {
    frameRate: frameRate || 30,
    effectiveFrameRate: (frameRate || 30) * multiplier,
    subFrameRate,
    tickRate: tickRateAttr || (frameRate ? frameRate * subFrameRate : 1)
  };
  const ttml: NonNullable<DocumentMeta['ttml']> = {};
  const lang = root.attrs['xml:lang'];
  if (lang) ttml.lang = lang;
  if (frameRate) ttml.frameRate = frameRate * multiplier;
  if (tickRateAttr) ttml.tickRate = tickRateAttr;
  meta.ttml = ttml;

  // Styles declared in <head><styling>.
  const styles = new Map<string, XmlElement>();
  const elements = (el: XmlElement) => el.children.filter((c): c is XmlElement => typeof c !== 'string');
  const head = elements(root).find(e => e.local === 'head');
  if (head) {
    const stack = [head];
    while (stack.length) {
      const e = stack.pop()!;
      for (const c of elements(e)) {
        if (c.local === 'style') { const id = c.attrs['xml:id'] ?? attr(c, 'id'); if (id) styles.set(id, c); }
        stack.push(c);
      }
    }
  }
  const resolve = (el: XmlElement, base: Props, features: Set<string>, depth = 0): Props => {
    const p: Props = { ...base };
    const apply = (src: XmlElement) => {
      for (const [k, v] of Object.entries(src.attrs)) {
        const key = k.includes(':') ? k.slice(k.indexOf(':') + 1) : k;
        if (!k.startsWith('tts:')) continue;
        if (key === 'fontStyle') p.i = /italic|oblique/.test(v);
        else if (key === 'fontWeight') p.b = v.trim() === 'bold';
        else if (key === 'textDecoration') p.u = /(^|\s)underline/.test(v);
        else if (COLOR_PROPS.has(key)) features.add('colors');
        else if (POSITION_PROPS.has(key)) features.add('positioning');
        else features.add('styling');
      }
    };
    const refs = (attr(el, 'style') ?? '').trim();
    if (refs && depth < 8) {
      for (const id of refs.split(/\s+/)) {
        const s = styles.get(id);
        if (s) { Object.assign(p, resolve(s, {}, features, depth + 1)); }
      }
    }
    apply(el);
    return p;
  };

  const body = elements(root).find(e => e.local === 'body');
  const cueLines: number[] = [];
  if (!body) return cueLines;

  const time = (el: XmlElement, name: string): number | null | undefined => {
    const v = attr(el, name);
    if (v === undefined) return undefined;
    const t = parseTimeExpression(v, rates);
    if (t === null) ctx.problem('invalid-time-expression', { value: v.slice(0, 40) }, { line: el.line });
    return t;
  };
  const interval = (el: XmlElement, parentBegin: number, parentEnd: number | undefined) => {
    const b = time(el, 'begin'), e = time(el, 'end'), d = time(el, 'dur');
    if (b === null || e === null || d === null) return null;
    const begin = parentBegin + (b ?? 0);
    let end: number | undefined = e !== undefined ? parentBegin + e : d !== undefined ? begin + d : parentEnd;
    if (parentEnd !== undefined && end !== undefined && end > parentEnd && e === undefined && d === undefined) end = parentEnd;
    return { begin, end, timed: b !== undefined || e !== undefined || d !== undefined };
  };

  const textOf = (el: XmlElement, props: Props, features: Set<string>, pBegin: number): { text: string; minB?: number; maxE?: number } => {
    let s = '';
    let minB: number | undefined, maxE: number | undefined;
    for (const c of el.children) {
      if (typeof c === 'string') { s += c.replace(/[ \t\r\n]+/g, ' '); continue; }
      if (c.local === 'br') { s += '\n'; continue; }
      if (c.local === 'metadata' || c.local === 'set') continue;
      const cp = resolve(c, props, features);
      if (attr(c, 'begin') !== undefined || attr(c, 'end') !== undefined) {
        const iv = interval(c, pBegin, undefined);
        if (iv) { minB = Math.min(minB ?? iv.begin, iv.begin); if (iv.end !== undefined) maxE = Math.max(maxE ?? iv.end, iv.end); }
        features.add('karaoke');
      }
      const inner = textOf(c, cp, features, pBegin);
      if (inner.minB !== undefined) minB = Math.min(minB ?? inner.minB, inner.minB);
      if (inner.maxE !== undefined) maxE = Math.max(maxE ?? inner.maxE, inner.maxE);
      let t = inner.text;
      if (cp.u && !props.u) t = `<u>${t}</u>`;
      if (cp.b && !props.b) t = `<b>${t}</b>`;
      if (cp.i && !props.i) t = `<i>${t}</i>`;
      s += t;
    }
    return { text: s, minB, maxE };
  };

  const walk = (el: XmlElement, begin: number, end: number | undefined, region: string | undefined, props: Props, depth: number) => {
    if (depth > 64) return;
    for (const c of elements(el)) {
      if (c.local === 'metadata') continue;
      const reg = attr(c, 'region') ?? region;
      const iv = interval(c, begin, end);
      if (!iv) continue;
      if (c.local === 'p') {
        const features = new Set<string>();
        const pp = resolve(c, props, features);
        const r = textOf(c, {}, features, iv.begin);
        let text = r.text.split('\n').map(l => l.replace(/ {2,}/g, ' ').trim()).join('\n');
        if (pp.u) text = `<u>${text}</u>`;
        if (pp.b) text = `<b>${text}</b>`;
        if (pp.i) text = `<i>${text}</i>`;
        let s = iv.begin, e = iv.end;
        if (!iv.timed && r.minB !== undefined && r.maxE !== undefined && begin === 0 && end === undefined) { s = r.minB; e = r.maxE; features.delete('karaoke'); }
        if (e === undefined) { ctx.problem('untimed-paragraph', undefined, { line: c.line }); continue; }
        for (const f of features) ctx.drop(f);
        const cue: Cue = { id: createCueId(), start: s, end: e, text };
        if (reg) cue.region = reg;
        const id = c.attrs['xml:id'];
        if (id) cue.identifier = id;
        ctx.add(cue);
        cueLines.push(c.line);
      } else {
        const features = new Set<string>();
        const np = resolve(c, props, features);
        walk(c, iv.begin, iv.end, reg, np, depth + 1);
      }
    }
  };
  const bodyIv = interval(body, 0, undefined);
  if (bodyIv) {
    const f = new Set<string>();
    walk(body, bodyIv.begin, bodyIv.end, attr(body, 'region'), resolve(body, {}, f), 0);
  }
  return cueLines;
}

export function serializeTtml(cues: Cue[], meta: DocumentMeta | undefined, options: SerializeOptions = {}): string {
  const langRaw = options.ttmlLang ?? meta?.ttml?.lang ?? 'und';
  const lang = /^[A-Za-z0-9-]{1,35}$/.test(langRaw) ? langRaw : 'und';
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling" xml:lang="${lang}">`,
    '  <body>',
    '    <div>'
  ];
  for (const c of cues) {
    const text = options.stripFormatting ? inlineTokens(stripMarkup(c.text)) : inlineTokens(c.text);
    const body = renderTokens(text, {
      text: v => escapeXml(v).replace(/\r/g, '').replace(/\n/g, '<br/>'),
      open: (tag, color) => {
        if (tag === 'i') return '<span tts:fontStyle="italic">';
        if (tag === 'b') return '<span tts:fontWeight="bold">';
        if (tag === 'u') return '<span tts:textDecoration="underline">';
        const hex = cssHex(color);
        return hex ? `<span tts:color="#${hex.toLowerCase()}">` : '<span>';
      },
      close: () => '</span>'
    });
    out.push(`      <p begin="${formatTimestamp(c.start, 'ttml')}" end="${formatTimestamp(c.end, 'ttml')}">${body}</p>`);
  }
  out.push('    </div>', '  </body>', '</tt>');
  return out.join('\n') + '\n';
}
