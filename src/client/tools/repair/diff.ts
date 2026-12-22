/**
 * Line-based diff (Myers O((N+M)·D)) with common prefix/suffix trimming and an edit-distance cap so very large
 * rewrites degrade gracefully instead of freezing the tab. Pure functions, no DOM.
 */
export type DiffOp =
  | { type: 'eq'; a: number; b: number; text: string }
  | { type: 'del'; a: number; text: string }
  | { type: 'ins'; b: number; text: string };

export interface DiffResult {
  ops: DiffOp[];
  added: number;
  removed: number;
}

export const splitLines = (text: string): string[] => text.replace(/\r\n?/g, '\n').split('\n');

/** Returns null when the edit distance exceeds maxEdits (caller shows a fallback view). */
export function diffLines(before: string, after: string, maxEdits = 4000): DiffResult | null {
  const a = splitLines(before);
  const b = splitLines(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }

  // Intern lines to integers for fast comparison.
  const ids = new Map<string, number>();
  const intern = (s: string) => { let id = ids.get(s); if (id === undefined) { id = ids.size; ids.set(s, id); } return id; };
  const ma = Int32Array.from(a.slice(start, endA), intern);
  const mb = Int32Array.from(b.slice(start, endB), intern);
  const middle = myers(ma, mb, maxEdits);
  if (!middle) return null;

  const ops: DiffOp[] = [];
  for (let i = 0; i < start; i++) ops.push({ type: 'eq', a: i, b: i, text: a[i] });
  let added = 0, removed = 0;
  for (const op of middle) {
    if (op.type === 'eq') ops.push({ type: 'eq', a: start + op.a, b: start + op.b, text: a[start + op.a] });
    else if (op.type === 'del') { removed++; ops.push({ type: 'del', a: start + op.a, text: a[start + op.a] }); }
    else { added++; ops.push({ type: 'ins', b: start + op.b, text: b[start + op.b] }); }
  }
  for (let i = 0; i < a.length - endA; i++) ops.push({ type: 'eq', a: endA + i, b: endB + i, text: a[endA + i] });
  return { ops, added, removed };
}

type RawOp = { type: 'eq'; a: number; b: number } | { type: 'del'; a: number } | { type: 'ins'; b: number };

function myers(a: Int32Array, b: Int32Array, maxD: number): RawOp[] | null {
  const n = a.length, m = b.length;
  if (n === 0 && m === 0) return [];
  const limit = Math.min(n + m, maxD);
  const off = limit + 1;
  const v = new Int32Array(2 * limit + 3);
  const trace: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    // Snapshot of the previous round, covering k in [-d-1, d+1].
    trace.push(v.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return backtrack(trace, n, m);
    }
  }
  return null;
}

function backtrack(trace: Int32Array[], n: number, m: number): RawOp[] {
  const out: RawOp[] = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const snap = trace[d];
    const at = (k: number) => snap[k + d + 1];
    const k = x - y;
    const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
    const prevX = at(prevK);
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) { out.push({ type: 'eq', a: x - 1, b: y - 1 }); x--; y--; }
    if (d > 0) {
      if (x === prevX) out.push({ type: 'ins', b: y - 1 });
      else out.push({ type: 'del', a: x - 1 });
    }
    x = prevX; y = prevY;
  }
  return out.reverse();
}

export interface Hunk { ops: DiffOp[]; skippedBefore: number }

/** Group changes into hunks with `context` unchanged lines around each change. */
export function hunks(ops: DiffOp[], context = 2): { hunks: Hunk[]; skippedAfter: number } {
  const changed = ops.map(op => op.type !== 'eq');
  const keep = new Uint8Array(ops.length);
  for (let i = 0; i < ops.length; i++) {
    if (!changed[i]) continue;
    for (let j = Math.max(0, i - context); j <= Math.min(ops.length - 1, i + context); j++) keep[j] = 1;
  }
  const result: Hunk[] = [];
  let current: Hunk | null = null;
  let skipped = 0;
  for (let i = 0; i < ops.length; i++) {
    if (keep[i]) {
      if (!current) { current = { ops: [], skippedBefore: skipped }; result.push(current); skipped = 0; }
      current.ops.push(ops[i]);
    } else {
      current = null;
      skipped++;
    }
  }
  return { hunks: result, skippedAfter: skipped };
}
