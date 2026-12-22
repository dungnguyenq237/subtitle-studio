/**
 * Dependency-free HTML helpers for the static checks. Designed for the generator's own output
 * (well-formed, quoted attributes), not as a general-purpose parser.
 */

export interface Tag { name: string; attrs: Record<string, string>; index: number }

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', hellip: '…', mdash: '—', ndash: '–',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·', rarr: '→', larr: '←', times: '×'
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Replace comments and the *contents* of script/style elements with spaces (tags themselves are kept). */
export function maskNonMarkup(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, m => ' '.repeat(m.length))
    .replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2\s*>)/gi, (_m, open: string, _n, body: string, close: string) => open + ' '.repeat(body.length) + close);
}

export function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** All start tags with the given names (lowercase). Pass a masked document to ignore script/comment bodies. */
export function findTags(html: string, names: string[]): Tag[] {
  const wanted = new Set(names.map(n => n.toLowerCase()));
  const out: Tag[] = [];
  const re = /<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const name = m[1].toLowerCase();
    if (wanted.has(name)) out.push({ name, attrs: parseAttrs(m[2]), index: m.index });
  }
  return out;
}

/** Raw inner content of every element `name` (first-level match, non-nested). */
export function elementContents(html: string, name: string): { attrs: Record<string, string>; content: string }[] {
  const re = new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)</${name}\\s*>`, 'gi');
  const out: { attrs: Record<string, string>; content: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push({ attrs: parseAttrs(m[1]), content: m[2] });
  return out;
}

/** Visible text: drops head, script, style, template, svg, noscript, hidden elements are not evaluated. */
export function visibleText(html: string): string {
  return decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(head|script|style|template|svg|noscript)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Inner HTML of <main>, or the body when there is no main element. */
export function mainHtml(html: string): string {
  const main = /<main\b[^>]*>([\s\S]*)<\/main\s*>/i.exec(html);
  if (main) return main[1];
  const body = /<body\b[^>]*>([\s\S]*)<\/body\s*>/i.exec(html);
  return body ? body[1] : html;
}

const CJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]/g;

/** Approximate word count. CJK characters count as half a word each (no spaces between words). */
export function wordCount(text: string): number {
  const cjk = (text.match(CJK) ?? []).length;
  const rest = text.replace(CJK, ' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  return rest + Math.ceil(cjk / 2);
}

export function titleOf(html: string): string | null {
  const m = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  return m ? decodeEntities(m[1]).replace(/\s+/g, ' ').trim() : null;
}

export interface HeadInfo {
  title: string | null;
  metaName: Map<string, string[]>;
  metaProperty: Map<string, string[]>;
  links: Tag[];
  htmlAttrs: Record<string, string>;
  isRedirectStub: boolean;
}

export function headInfo(html: string): HeadInfo {
  const masked = maskNonMarkup(html);
  const metaName = new Map<string, string[]>();
  const metaProperty = new Map<string, string[]>();
  let isRedirectStub = false;
  for (const tag of findTags(masked, ['meta'])) {
    const content = tag.attrs.content ?? '';
    if (tag.attrs.name) push(metaName, tag.attrs.name.toLowerCase(), content);
    if (tag.attrs.property) push(metaProperty, tag.attrs.property.toLowerCase(), content);
    if ((tag.attrs['http-equiv'] ?? '').toLowerCase() === 'refresh') isRedirectStub = true;
  }
  const htmlTag = findTags(masked, ['html'])[0];
  return {
    title: titleOf(html), metaName, metaProperty, isRedirectStub,
    links: findTags(masked, ['link']), htmlAttrs: htmlTag?.attrs ?? {}
  };
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  map.set(key, [...(map.get(key) ?? []), value]);
}

/** All id values (and legacy <a name>) in the document, with counts. */
export function idCounts(html: string): Map<string, number> {
  const counts = new Map<string, number>();
  const masked = maskNonMarkup(html);
  for (const m of masked.matchAll(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const id = decodeEntities(m[1] ?? m[2] ?? '');
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  for (const tag of findTags(masked, ['a'])) if (tag.attrs.name && !counts.has(tag.attrs.name)) counts.set(tag.attrs.name, 1);
  return counts;
}
