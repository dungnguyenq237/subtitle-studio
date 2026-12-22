/**
 * Safe inline markup for previews. Only <i>, <b> and <u> (no attributes) become elements; every other
 * character — including other tags — stays literal text. Output is built with DOM APIs, never markup strings.
 */
export type InlineTag = 'i' | 'b' | 'u';
export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: InlineTag; children: InlineNode[] };

const TOKEN = /<(\/?)([ibu])>|\r?\n/gi;

export function parseInline(text: string): InlineNode[] {
  const root: InlineNode[] = [];
  const stack: { tag: InlineTag; children: InlineNode[] }[] = [];
  const current = () => (stack.length ? stack[stack.length - 1].children : root);
  const pushText = (s: string) => {
    if (!s) return;
    const list = current();
    const last = list[list.length - 1];
    if (last && last.type === 'text') last.text += s; else list.push({ type: 'text', text: s });
  };
  let pos = 0;
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(text); m; m = TOKEN.exec(text)) {
    pushText(text.slice(pos, m.index));
    pos = m.index + m[0].length;
    if (m[0].endsWith('\n')) { current().push({ type: 'br' }); continue; }
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase() as InlineTag;
    if (!closing) {
      const node = { type: tag, children: [] as InlineNode[] };
      current().push(node);
      stack.push({ tag, children: node.children });
      continue;
    }
    // Close the nearest matching open tag (implicitly closing tags opened after it); stray closers are text.
    const at = stack.map(s => s.tag).lastIndexOf(tag);
    if (at === -1) pushText(m[0]); else stack.length = at;
  }
  pushText(text.slice(pos));
  return root;
}

/** Text without <i>/<b>/<u> tags (other characters untouched). */
export function plainText(text: string): string {
  return text.replace(/<\/?[ibu]>/gi, '');
}

/** Characters per line (markup removed) and lines, for live inspector stats. */
export function lineStats(text: string): { lines: number; maxLine: number; chars: number } {
  const lines = plainText(text).split(/\r?\n/);
  let maxLine = 0, chars = 0;
  for (const line of lines) { const n = [...line].length; chars += n; if (n > maxLine) maxLine = n; }
  return { lines: text.trim() ? lines.length : 0, maxLine, chars };
}

/** Build a DOM fragment from untrusted cue text. */
export function inlineFragment(text: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const build = (nodes: InlineNode[], parent: Node) => {
    for (const node of nodes) {
      if (node.type === 'text') parent.appendChild(document.createTextNode(node.text));
      else if (node.type === 'br') parent.appendChild(document.createElement('br'));
      else { const e = document.createElement(node.type); build(node.children, e); parent.appendChild(e); }
    }
  };
  build(parseInline(text), frag);
  return frag;
}
