/** Inline markup helpers: stripping, safe tag tokenizing/balancing, entity decoding, ASS override conversion. */

const OVERRIDE_BLOCK = /\{\\[^{}]*\}/g;
const TAG = /<\/?[A-Za-z][^<>\n]*>/g;
const VTT_TIMESTAMP_TAG = /<\d{1,9}(?::\d{2}){1,2}[.,]\d{1,3}>/g;

/** Remove <i>/<b>/<u> and any other tags/override blocks, returning plain text. */
export function stripMarkup(text: string): string {
  return String(text ?? '').replace(OVERRIDE_BLOCK, '').replace(VTT_TIMESTAMP_TAG, '').replace(TAG, '');
}

export type InlineTag = 'i' | 'b' | 'u' | 'font';
export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'open'; tag: InlineTag; color?: string }
  | { type: 'close'; tag: InlineTag };

const INLINE = /<(\/?)(i|b|u|font)(\s[^<>]*)?>/gi;
const COLOR_ATTR = /color\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

export function fontColor(attrs: string | undefined): string | undefined {
  if (!attrs) return undefined;
  const m = COLOR_ATTR.exec(attrs);
  const v = (m?.[1] ?? m?.[2] ?? m?.[3] ?? '').trim();
  return /^#?[0-9A-Za-z]{1,20}$/.test(v) ? v : undefined;
}

/**
 * Tokenize cue text into text and balanced <i>/<b>/<u>/<font color> tags.
 * Unmatched closing tags are dropped; unclosed tags are closed at the end; crossing tags are re-nested.
 */
export function inlineTokens(text: string): InlineToken[] {
  const out: InlineToken[] = [];
  const stack: { tag: InlineTag; color?: string }[] = [];
  let last = 0;
  INLINE.lastIndex = 0;
  const pushText = (s: string) => { if (s) out.push({ type: 'text', value: s }); };
  for (let m = INLINE.exec(text); m; m = INLINE.exec(text)) {
    pushText(text.slice(last, m.index));
    last = m.index + m[0].length;
    const tag = m[2].toLowerCase() as InlineTag;
    if (!m[1]) {
      const color = tag === 'font' ? fontColor(m[3]) : undefined;
      if (tag === 'font' && !color) { stack.push({ tag, color: '' }); continue; }
      stack.push({ tag, color });
      out.push(color ? { type: 'open', tag, color } : { type: 'open', tag });
    } else {
      let idx = -1;
      for (let k = stack.length - 1; k >= 0; k--) if (stack[k].tag === tag) { idx = k; break; }
      if (idx < 0) continue;
      const above = stack.splice(idx);
      for (let k = above.length - 1; k >= 0; k--) if (above[k].color !== '') out.push({ type: 'close', tag: above[k].tag });
      for (let k = 1; k < above.length; k++) {
        stack.push(above[k]);
        if (above[k].color !== '') out.push(above[k].color ? { type: 'open', tag: above[k].tag, color: above[k].color } : { type: 'open', tag: above[k].tag });
      }
    }
  }
  pushText(text.slice(last));
  for (let k = stack.length - 1; k >= 0; k--) if (stack[k].color !== '') out.push({ type: 'close', tag: stack[k].tag });
  // Drop empty open/close pairs.
  const compact: InlineToken[] = [];
  for (const t of out) {
    const prev = compact[compact.length - 1];
    if (t.type === 'close' && prev?.type === 'open' && prev.tag === t.tag) { compact.pop(); continue; }
    compact.push(t);
  }
  return compact;
}

export interface TokenRenderer {
  text(value: string): string;
  open(tag: InlineTag, color?: string): string;
  close(tag: InlineTag, color?: string): string;
}

export function renderTokens(tokens: InlineToken[], r: TokenRenderer): string {
  let s = '';
  const colors: (string | undefined)[] = [];
  for (const t of tokens) {
    if (t.type === 'text') s += r.text(t.value);
    else if (t.type === 'open') { if (t.tag === 'font') colors.push(t.color); s += r.open(t.tag, t.color); }
    else s += r.close(t.tag, t.tag === 'font' ? colors.pop() : undefined);
  }
  return s;
}

/** True when the text carries <i>/<b>/<u>. */
export function hasBasicFormatting(text: string): boolean {
  return /<\/?[ibu]>/i.test(text);
}
export function hasFontColor(text: string): boolean {
  return /<font\s[^<>]*color/i.test(text);
}

/* ---------- entities ---------- */
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', lrm: '\u200E', rlm: '\u200F' };
const ENTITY = /&(#[xX][0-9A-Fa-f]{1,6}|#\d{1,7}|[A-Za-z][A-Za-z0-9]{0,31});/g;

export function codePointOk(cp: number): boolean {
  return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff);
}

/** Decode numeric references and a fixed set of named entities. Unknown entities are kept literally. */
export function decodeEntities(text: string, named: 'xml' | 'html' = 'html', onUnknown?: (entity: string) => void): string {
  if (!text.includes('&')) return text;
  return text.replace(ENTITY, (m, body: string) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return codePointOk(cp) ? String.fromCodePoint(cp) : m;
    }
    if (named === 'xml' && !['amp', 'lt', 'gt', 'quot', 'apos'].includes(body)) { onUnknown?.(m); return m; }
    const v = NAMED[body];
    if (v === undefined) { onUnknown?.(m); return m; }
    return v;
  });
}

export function escapeXml(text: string, attr = false): string {
  let s = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (attr) s = s.replace(/"/g, '&quot;');
  // Characters not allowed in XML 1.0
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

/* ---------- ASS override tags ---------- */
export type AssFeature = 'positioning' | 'colors' | 'karaoke' | 'effects' | 'styling' | 'notes';

function classifyAssTag(tag: string): AssFeature | 'i' | 'b' | 'u' | 'r' | 'p' | null {
  if (!tag) return null;
  if (/^i\d*$/.test(tag)) return 'i';
  if (/^b\d*$/.test(tag)) return 'b';
  if (/^u\d*$/.test(tag)) return 'u';
  if (/^r/.test(tag)) return 'r';
  if (/^p\d/.test(tag)) return 'p';
  if (/^(alpha|[1-4]a|[1-4]?c)(&|\(|$|H)/i.test(tag) || /^[1-4]?c&/i.test(tag)) return 'colors';
  if (/^(pos|move|org|an\d|a\d)/.test(tag)) return 'positioning';
  if (/^(kf|ko|k|K)\d/.test(tag)) return 'karaoke';
  if (/^(fn|fs\d|fs$|fe|s\d)/.test(tag)) return 'styling';
  return 'effects';
}

export interface AssTextResult { text: string; features: Set<AssFeature> }

/**
 * Convert ASS dialogue text to cue text: \N \n → newline, \h → NBSP, {\i1}{\b1}{\u1} → tags,
 * everything else is removed and reported via `features`. `srt` mode (override blocks found in SRT files)
 * only interprets {\...} blocks and leaves backslashes and plain braces alone.
 */
export function assToCueText(raw: string, srt = false): AssTextResult {
  const features = new Set<AssFeature>();
  const want = { i: false, b: false, u: false };
  const open: ('i' | 'b' | 'u')[] = [];
  let out = '';
  let drawing = false;
  const sync = () => {
    // Close tags no longer wanted (and anything opened after them), then open wanted ones.
    const cut = open.findIndex(t => !want[t]);
    if (cut >= 0) {
      for (let k = open.length - 1; k >= cut; k--) out += `</${open[k]}>`;
      open.length = cut;
    }
    for (const t of ['i', 'b', 'u'] as const) if (want[t] && !open.includes(t)) { out += `<${t}>`; open.push(t); }
  };
  const emit = (s: string) => { if (drawing) return; sync(); out += s; };
  const block = (body: string) => {
    if (!body.includes('\\')) { if (!srt) features.add('notes'); return; }
    for (const tag of body.split('\\').slice(1)) {
      const t = tag.trim();
      const kind = classifyAssTag(t);
      if (kind === 'i' || kind === 'u') want[kind] = t.length > 1 && t[1] !== '0';
      else if (kind === 'b') { const n = Number(t.slice(1) || 0); want.b = n === 1 || n >= 600; }
      else if (kind === 'r') { want.i = want.b = want.u = false; if (t.length > 1) features.add('styling'); }
      else if (kind === 'p') { drawing = Number(t.slice(1)) > 0; features.add('effects'); }
      else if (kind) features.add(kind);
    }
  };
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && !srt && i + 1 < raw.length) {
      const n = raw[i + 1];
      if (n === 'N' || n === 'n') { emit('\n'); i++; continue; }
      if (n === 'h') { emit('\u00A0'); i++; continue; }
      if (n === '{' || n === '}') { emit(n); i++; continue; }
    }
    if (ch === '{' && (!srt || raw[i + 1] === '\\')) {
      const j = raw.indexOf('}', i + 1);
      if (j > i) { block(raw.slice(i + 1, j)); i = j; continue; }
    }
    if (ch === '\r') continue;
    emit(ch);
  }
  for (let k = open.length - 1; k >= 0; k--) out += `</${open[k]}>`;
  return { text: out.replace(/<([ibu])><\/\1>/g, ''), features };
}

/** Features used in raw ASS text (without converting). */
export function assFeatures(raw: string): Set<AssFeature> {
  return assToCueText(raw).features;
}

const NAMED_COLORS: Record<string, string> = {
  white: 'FFFFFF', black: '000000', red: 'FF0000', green: '008000', lime: '00FF00', blue: '0000FF',
  yellow: 'FFFF00', cyan: '00FFFF', aqua: '00FFFF', magenta: 'FF00FF', fuchsia: 'FF00FF', gray: '808080',
  grey: '808080', silver: 'C0C0C0', orange: 'FFA500', purple: '800080', navy: '000080'
};

/** '#RRGGBB' / 'RRGGBB' / '#RGB' / named → 'RRGGBB' (uppercase) or undefined. */
export function cssHex(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const v = color.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(v)) return v.toUpperCase();
  if (/^[0-9A-Fa-f]{3}$/.test(v)) return v.split('').map(c => c + c).join('').toUpperCase();
  return NAMED_COLORS[v.toLowerCase()];
}

/** Cue text → ASS dialogue text: tags → override blocks, braces escaped, newlines → \N. */
export function cueTextToAss(text: string): string {
  return renderTokens(inlineTokens(text), {
    text: v => v.replace(/\r/g, '').replace(/[{}]/g, m => '\\' + m).replace(/\n/g, '\\N'),
    open: (tag, color) => {
      if (tag === 'font') { const hex = cssHex(color); return hex ? `{\\c&H${hex.slice(4, 6)}${hex.slice(2, 4)}${hex.slice(0, 2)}&}` : ''; }
      return `{\\${tag}1}`;
    },
    close: (tag, color) => (tag === 'font' ? (cssHex(color) ? '{\\c}' : '') : `{\\${tag}0}`)
  });
}

/* ---------- SRT and VTT inline normalization (parse side) ---------- */
const ANY_TAG = /<(\/?)([A-Za-z][A-Za-z0-9]*)(\s[^<>]*)?>/g;

/** Normalize SRT cue text: <I>→<i>, keep <font color>, drop other tags and ASS overrides (reported). */
export function normalizeSrtText(raw: string, report: (feature: string) => void): string {
  let text = raw;
  if (text.includes('{\\')) {
    const r = assToCueText(text, true);
    text = r.text;
    for (const f of r.features) report(f);
  }
  if (!text.includes('<')) return text;
  const fontKept: boolean[] = [];
  return text.replace(ANY_TAG, (m, close: string, name: string, attrs: string | undefined) => {
    const tag = name.toLowerCase();
    if (tag === 'i' || tag === 'b' || tag === 'u') return `<${close}${tag}>`;
    if (tag === 'font') {
      if (close) return fontKept.pop() ? '</font>' : '';
      const color = fontColor(attrs);
      if (attrs && /face|size/i.test(attrs)) report('styling');
      fontKept.push(!!color);
      return color ? `<font color="${color}">` : '';
    }
    report('styling');
    return '';
  });
}

export interface VttTextResult { text: string; speaker?: string }

/** Convert WebVTT cue text: voices → speaker, classes/lang/ruby/timestamps removed (reported), entities decoded. */
export function vttToCueText(raw: string, report: (feature: string) => void): VttTextResult {
  let speaker: string | undefined;
  let out = '';
  let last = 0;
  const re = /<([^<>\n]*)>/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    out += decodeEntities(raw.slice(last, m.index));
    last = m.index + m[0].length;
    const body = m[1].trim();
    const closing = body.startsWith('/');
    const nameMatch = /^\/?([A-Za-z]+|\d)/.exec(body);
    const name = nameMatch ? nameMatch[1].toLowerCase() : '';
    if (/^\d/.test(body)) { report('karaoke'); continue; }
    if (name === 'i' || name === 'b' || name === 'u') {
      if (!closing && body.includes('.')) report('vtt-markup');
      out += closing ? `</${name}>` : `<${name}>`;
    } else if (name === 'v') {
      if (closing) continue;
      const voice = decodeEntities(body.replace(/^v(\.[^\s]*)?\s*/, '').trim());
      if (speaker === undefined && voice) speaker = voice;
      else if (voice && voice !== speaker) report('voices');
      if (/^v\./.test(body)) report('vtt-markup');
    } else if (name === 'rt') {
      out += closing ? ')' : '(';
      report('vtt-markup');
    } else if (name === 'c') {
      if (!closing && body.length > 1) report('vtt-markup');
    } else {
      // lang, ruby, unknown tags
      if (!closing) report('vtt-markup');
    }
  }
  out += decodeEntities(raw.slice(last));
  return speaker === undefined ? { text: out } : { text: out, speaker };
}

/** Cue text → WebVTT payload: allowed tags kept, everything else escaped; "-->" neutralized. */
export function cueTextToVtt(text: string): string {
  return renderTokens(inlineTokens(text), {
    text: v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    open: tag => (tag === 'font' ? '' : `<${tag}>`),
    close: tag => (tag === 'font' ? '' : `</${tag}>`)
  });
}

/** Cue text → SRT payload: balanced tags. */
export function cueTextToSrt(text: string): string {
  return renderTokens(inlineTokens(text), {
    text: v => v,
    open: (tag, color) => (tag === 'font' ? `<font color="${color}">` : `<${tag}>`),
    close: tag => `</${tag}>`
  });
}
