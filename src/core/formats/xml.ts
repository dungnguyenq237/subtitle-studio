/**
 * Minimal, safe XML reader for TTML/DFXP. No DTD processing: DOCTYPE is skipped (reported), external
 * entities are never resolved, only the five predefined entities and numeric references are decoded.
 * Iterative (no recursion) with a depth limit; works in Node, browsers and Web Workers.
 */
import { decodeEntities } from '../markup';

export interface XmlElement {
  name: string;
  /** Local name without namespace prefix. */
  local: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  line: number;
}
export type XmlNode = XmlElement | string;

export interface XmlDiag { code: 'doctype-ignored' | 'xml-malformed' | 'unknown-entity'; line: number; detail?: string; entity?: string }

export const MAX_XML_DEPTH = 256;

export function localName(name: string): string {
  const i = name.indexOf(':');
  return i >= 0 ? name.slice(i + 1) : name;
}

/** Attribute lookup by local name (e.g. 'fontStyle' matches tts:fontStyle); xml:* attributes by full name. */
export function attr(el: XmlElement, local: string): string | undefined {
  if (local in el.attrs) return el.attrs[local];
  for (const k of Object.keys(el.attrs)) if (localName(k) === local && !k.startsWith('xmlns')) return el.attrs[k];
  return undefined;
}

export function parseXml(src: string, report: (d: XmlDiag) => void): XmlElement | null {
  let lineAt = 0, line = 1;
  const lineOf = (pos: number) => {
    for (let k = lineAt; k < pos; k++) if (src.charCodeAt(k) === 10) line++;
    lineAt = Math.max(lineAt, pos);
    return line;
  };
  const docRoot: XmlElement = { name: '#document', local: '#document', attrs: {}, children: [], line: 1 };
  const stack: XmlElement[] = [docRoot];
  let pos = 0;
  const n = src.length;
  const addText = (t: string, at: number) => {
    if (!t || stack.length === 1) return;
    const decoded = decodeEntities(t, 'xml', entity => report({ code: 'unknown-entity', line: lineOf(at), entity }));
    stack[stack.length - 1].children.push(decoded);
  };
  while (pos < n) {
    const lt = src.indexOf('<', pos);
    if (lt < 0) { addText(src.slice(pos), pos); break; }
    addText(src.slice(pos, lt), pos);
    if (src.startsWith('<!--', lt)) {
      const e = src.indexOf('-->', lt + 4);
      pos = e < 0 ? n : e + 3;
      continue;
    }
    if (src.startsWith('<![CDATA[', lt)) {
      const e = src.indexOf(']]>', lt + 9);
      const t = src.slice(lt + 9, e < 0 ? n : e);
      if (stack.length > 1 && t) stack[stack.length - 1].children.push(t);
      pos = e < 0 ? n : e + 3;
      continue;
    }
    if (src.startsWith('<!', lt)) {
      report({ code: 'doctype-ignored', line: lineOf(lt) });
      const gt = src.indexOf('>', lt);
      const br = src.indexOf('[', lt);
      if (br >= 0 && (gt < 0 || br < gt)) {
        const close = src.indexOf(']', br);
        const end = close < 0 ? -1 : src.indexOf('>', close);
        pos = end < 0 ? n : end + 1;
      } else pos = gt < 0 ? n : gt + 1;
      continue;
    }
    if (src.startsWith('<?', lt)) {
      const e = src.indexOf('?>', lt + 2);
      pos = e < 0 ? n : e + 2;
      continue;
    }
    // Find the end of the tag, honoring quotes.
    let k = lt + 1, quote = '';
    for (; k < n; k++) {
      const ch = src[k];
      if (quote) { if (ch === quote) quote = ''; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') break;
      else if (ch === '<') break;
    }
    if (k >= n || src[k] !== '>') {
      report({ code: 'xml-malformed', line: lineOf(lt), detail: 'unclosed tag' });
      addText(src.slice(lt, k), lt);
      pos = k;
      continue;
    }
    const body = src.slice(lt + 1, k);
    pos = k + 1;
    if (body.startsWith('/')) {
      const name = body.slice(1).trim();
      let idx = -1;
      for (let s = stack.length - 1; s > 0; s--) if (stack[s].name === name) { idx = s; break; }
      if (idx < 0) { report({ code: 'xml-malformed', line: lineOf(lt), detail: `unexpected </${name.slice(0, 30)}>` }); continue; }
      if (idx !== stack.length - 1) report({ code: 'xml-malformed', line: lineOf(lt), detail: `unclosed <${stack[stack.length - 1].name.slice(0, 30)}>` });
      stack.length = idx;
      continue;
    }
    const selfClosing = body.endsWith('/');
    const inner = selfClosing ? body.slice(0, -1) : body;
    const nm = /^\s*([A-Za-z_][\w.:-]*)/.exec(inner);
    if (!nm) { report({ code: 'xml-malformed', line: lineOf(lt), detail: 'bad tag' }); continue; }
    const attrs: Record<string, string> = {};
    const re = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    const rest = inner.slice(nm[0].length);
    for (let m = re.exec(rest); m; m = re.exec(rest)) attrs[m[1]] = decodeEntities(m[2] ?? m[3] ?? '', 'xml');
    const el: XmlElement = { name: nm[1], local: localName(nm[1]), attrs, children: [], line: lineOf(lt) };
    stack[stack.length - 1].children.push(el);
    if (!selfClosing) {
      if (stack.length > MAX_XML_DEPTH) { report({ code: 'xml-malformed', line: el.line, detail: 'nesting too deep' }); continue; }
      stack.push(el);
    }
  }
  if (stack.length > 1) report({ code: 'xml-malformed', line: lineOf(n), detail: `unclosed <${stack[stack.length - 1].name.slice(0, 30)}>` });
  return docRoot.children.find((c): c is XmlElement => typeof c !== 'string') ?? null;
}
