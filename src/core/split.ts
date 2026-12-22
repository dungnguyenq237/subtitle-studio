import type { Cue, SplitSpec } from './types';
import { cloneCue } from './cues';
import { subtitleError } from './messages';

/** Split cues into parts. With resetTimestamps each part (after the first) is moved to start at 0. */
export function splitSubtitles(cues: Cue[], spec: SplitSpec, options: { resetTimestamps?: boolean } = {}): Cue[][] {
  const sorted = cues.map((c, i) => ({ c, i })).sort((a, b) => a.c.start - b.c.start || a.i - b.i).map(x => cloneCue(x.c));
  const parts: { cues: Cue[]; boundary?: number }[] = [];
  const bad = () => subtitleError('invalid-split');
  if (spec.by === 'time') {
    if (!Array.isArray(spec.at)) throw bad();
    const points = [...new Set(spec.at.filter(p => Number.isFinite(p) && p > 0).map(p => Math.round(p)))].sort((a, b) => a - b);
    const bounds = [0, ...points];
    for (const b of bounds) parts.push({ cues: [], boundary: b });
    let k = 0;
    for (const c of sorted) {
      while (k + 1 < bounds.length && c.start >= bounds[k + 1]) k++;
      parts[k].cues.push(c);
    }
  } else if (spec.by === 'duration') {
    const every = Math.round(spec.every);
    if (!Number.isFinite(every) || every <= 0) throw bad();
    const map = new Map<number, Cue[]>();
    for (const c of sorted) {
      const k = Math.floor(c.start / every);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(c);
    }
    for (const k of [...map.keys()].sort((a, b) => a - b)) parts.push({ cues: map.get(k)!, boundary: k * every });
  } else if (spec.by === 'cue') {
    if (!Array.isArray(spec.at)) throw bad();
    const starts = [...new Set(spec.at.filter(n => Number.isInteger(n) && n > 1 && n <= sorted.length))].sort((a, b) => a - b);
    let prev = 0;
    for (const s of [...starts, sorted.length + 1]) { parts.push({ cues: sorted.slice(prev, s - 1) }); prev = s - 1; }
  } else if (spec.by === 'count') {
    const n = Math.floor(spec.parts);
    if (!Number.isFinite(n) || n < 1) throw bad();
    const size = Math.max(1, Math.ceil(sorted.length / n));
    for (let i = 0; i < sorted.length; i += size) parts.push({ cues: sorted.slice(i, i + size) });
  } else throw bad();

  const nonEmpty = parts.filter(p => p.cues.length);
  if (options.resetTimestamps) {
    nonEmpty.forEach((p, idx) => {
      const sub = p.boundary ?? (idx === 0 ? 0 : p.cues[0].start);
      if (!sub) return;
      for (const c of p.cues) { c.start = Math.max(0, c.start - sub); c.end = Math.max(c.start, c.end - sub); }
    });
  }
  return nonEmpty.map(p => p.cues);
}
