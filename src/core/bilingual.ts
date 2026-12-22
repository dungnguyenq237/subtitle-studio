import type { AlignmentRow, BilingualOptions, Cue } from './types';
import { createCueId } from './ids';
import { cssHex } from './markup';

/** Pair primary and secondary cues by time overlap (or nearest start within toleranceMs) or by index. */
export function alignCues(primary: Cue[], secondary: Cue[], options: { mode: 'time' | 'index'; toleranceMs: number }): AlignmentRow[] {
  if (options.mode === 'index') {
    const rows: AlignmentRow[] = [];
    for (let i = 0; i < Math.max(primary.length, secondary.length); i++) {
      const row: AlignmentRow = {};
      if (i < primary.length) row.primary = i;
      if (i < secondary.length) row.secondary = i;
      if (row.primary !== undefined && row.secondary !== undefined) row.deltaMs = Math.abs(primary[i].start - secondary[i].start);
      rows.push(row);
    }
    return rows;
  }
  const tol = Math.max(0, options.toleranceMs || 0);
  const sec = secondary.map((c, i) => i).sort((a, b) => secondary[a].start - secondary[b].start || a - b);
  const starts = sec.map(i => secondary[i].start);
  const maxDur = secondary.reduce((m, c) => Math.max(m, c.end - c.start), 0);
  const used = new Set<number>();
  const lowerBound = (v: number) => { let lo = 0, hi = starts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (starts[m] < v) lo = m + 1; else hi = m; } return lo; };
  // 1) Global greedy on overlap: largest overlaps are paired first; each cue is used once.
  const pairs: { p: number; s: number; overlap: number; delta: number }[] = [];
  primary.forEach((p, pi) => {
    for (let k = lowerBound(p.start - maxDur); k < sec.length && starts[k] < p.end; k++) {
      const s = secondary[sec[k]];
      const overlap = Math.min(p.end, s.end) - Math.max(p.start, s.start);
      if (overlap > 0) pairs.push({ p: pi, s: sec[k], overlap, delta: Math.abs(p.start - s.start) });
    }
  });
  pairs.sort((x, y) => y.overlap - x.overlap || x.delta - y.delta || x.p - y.p);
  const match = new Map<number, number>();
  for (const pr of pairs) {
    if (match.has(pr.p) || used.has(pr.s)) continue;
    match.set(pr.p, pr.s);
    used.add(pr.s);
  }
  // 2) Remaining primaries: nearest unused start within tolerance.
  const order = primary.map((c, i) => i).sort((x, y) => primary[x].start - primary[y].start || x - y);
  for (const pi of order) {
    if (match.has(pi)) continue;
    const p = primary[pi];
    let best = -1, bestDelta = Infinity;
    for (let k = lowerBound(p.start - tol); k < sec.length && starts[k] <= p.start + tol; k++) {
      const si = sec[k];
      const delta = Math.abs(p.start - starts[k]);
      if (!used.has(si) && delta < bestDelta) { best = si; bestDelta = delta; }
    }
    if (best >= 0) { match.set(pi, best); used.add(best); }
  }
  const rows: AlignmentRow[] = primary.map((p, pi) => {
    const si = match.get(pi);
    return si === undefined ? { primary: pi } : { primary: pi, secondary: si, deltaMs: Math.abs(p.start - secondary[si].start) };
  });
  secondary.forEach((_, si) => { if (!used.has(si)) rows.push({ secondary: si }); });
  const startOf = (r: AlignmentRow) => (r.primary !== undefined ? primary[r.primary].start : secondary[r.secondary!].start);
  return rows.map((r, i) => ({ r, i })).sort((a, b) => startOf(a.r) - startOf(b.r) || a.i - b.i).map(x => x.r);
}

/** One cue per row with primary/secondary text joined by '\n' (primary timing preferred). */
export function buildBilingual(primary: Cue[], secondary: Cue[], rows: AlignmentRow[], options: BilingualOptions): Cue[] {
  const wrap = (text: string, color?: string) => {
    const hex = cssHex(color);
    return hex && text ? `<font color="#${hex}">${text}</font>` : text;
  };
  const out: Cue[] = [];
  for (const row of rows) {
    const p = row.primary !== undefined ? primary[row.primary] : undefined;
    const s = row.secondary !== undefined ? secondary[row.secondary] : undefined;
    const base = p ?? s;
    if (!base) continue;
    const pt = p ? wrap(p.text.trim(), options.colors?.primary) : '';
    const st = s ? wrap(s.text.trim(), options.colors?.secondary) : '';
    const parts = options.primaryFirst ? [pt, st] : [st, pt];
    const cue: Cue = { id: createCueId(), start: base.start, end: base.end, text: parts.filter(Boolean).join('\n') };
    if (p?.speaker) cue.speaker = p.speaker;
    out.push(cue);
  }
  return out.map((c, i) => ({ c, i })).sort((a, b) => a.c.start - b.c.start || a.i - b.i).map(x => x.c);
}
