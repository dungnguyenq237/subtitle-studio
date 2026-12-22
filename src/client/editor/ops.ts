/**
 * Pure cue operations for the editor. Arrays and cue objects are treated as immutable: every operation
 * returns a new array and new objects only for cues it changed (structural sharing for undo history).
 * Invariant: cues are kept sorted by start time (stable), so table order == timeline order.
 */
import type { Cue } from '../../core';

export const MIN_DURATION = 100;
export const DEFAULT_DURATION = 2000;
/** Minimum free space (ms) before a new cue is clipped to the next cue instead of overlapping it. */
const MIN_GAP_FOR_CLIP = 300;

let counter = 0;
const seed = Math.random().toString(36).slice(2, 7);
/** Unique id for cues created in the editor (ids are internal and never exported). */
export function newId(): string {
  counter += 1;
  return `ed-${seed}-${counter.toString(36)}`;
}

/** Stable sort by start, then end. Returns the same array when already sorted. */
export function sortByStart(cues: readonly Cue[]): Cue[] {
  let sorted = true;
  for (let i = 1; i < cues.length; i++) {
    const a = cues[i - 1], b = cues[i];
    if (a.start > b.start || (a.start === b.start && a.end > b.end)) { sorted = false; break; }
  }
  if (sorted) return cues as Cue[];
  return cues.map((cue, i) => ({ cue, i }))
    .sort((x, y) => x.cue.start - y.cue.start || x.cue.end - y.cue.end || x.i - y.i)
    .map(x => x.cue);
}

/** First index whose start is >= t (binary search). */
export function lowerBound(cues: readonly Cue[], t: number): number {
  let lo = 0, hi = cues.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (cues[mid].start < t) lo = mid + 1; else hi = mid; }
  return lo;
}

export function maxDuration(cues: readonly Cue[]): number {
  let max = 0;
  for (const c of cues) if (c.end - c.start > max) max = c.end - c.start;
  return max;
}

/** Indexes of cues active at time t (start <= t < end), in start order. */
export function activeIndexes(cues: readonly Cue[], t: number, maxDur = maxDuration(cues)): number[] {
  const out: number[] = [];
  const hi = lowerBound(cues, t + 1); // cues starting at or before t
  for (let i = Math.max(0, lowerBound(cues, t - maxDur)); i < hi; i++) {
    if (cues[i].start <= t && t < cues[i].end) out.push(i);
  }
  return out;
}

/** Indexes of cues intersecting [from, to). */
export function indexesInRange(cues: readonly Cue[], from: number, to: number, maxDur = maxDuration(cues)): number[] {
  const out: number[] = [];
  const hi = lowerBound(cues, to);
  for (let i = Math.max(0, lowerBound(cues, from - maxDur)); i < hi; i++) if (cues[i].end > from) out.push(i);
  return out;
}

export function insertSorted(cues: readonly Cue[], cue: Cue): { cues: Cue[]; index: number } {
  let index = lowerBound(cues, cue.start);
  while (index < cues.length && cues[index].start === cue.start && cues[index].end <= cue.end) index++;
  const next = cues.slice();
  next.splice(index, 0, cue);
  return { cues: next, index };
}

/** A new empty cue starting at `start`, clipped before the next cue when there is room. */
export function newCueAt(cues: readonly Cue[], start: number, duration = DEFAULT_DURATION): Cue {
  const s = Math.max(0, Math.round(start));
  let end = s + duration;
  const next = cues[lowerBound(cues, s + 1)];
  if (next && next.start < end && next.start - s >= MIN_GAP_FOR_CLIP) end = next.start;
  return { id: newId(), start: s, end, text: '' };
}

export function removeCues(cues: readonly Cue[], ids: ReadonlySet<string>): Cue[] {
  return cues.filter(c => !ids.has(c.id));
}

export function updateCue(cues: readonly Cue[], id: string, patch: Partial<Omit<Cue, 'id'>>): Cue[] {
  let timing = false;
  const next = cues.map(c => {
    if (c.id !== id) return c;
    if ((patch.start !== undefined && patch.start !== c.start) || (patch.end !== undefined && patch.end !== c.end)) timing = true;
    return { ...c, ...patch };
  });
  return timing ? sortByStart(next) : next;
}

/** Copy each cue directly after itself (same duration, starting at its end). */
export function duplicateCues(cues: readonly Cue[], ids: ReadonlySet<string>): { cues: Cue[]; created: string[] } {
  const created: string[] = [];
  const extra: Cue[] = [];
  for (const c of cues) {
    if (!ids.has(c.id)) continue;
    const copy: Cue = { ...c, id: newId(), start: c.end, end: c.end + (c.end - c.start), identifier: undefined };
    created.push(copy.id);
    extra.push(copy);
  }
  return { cues: sortByStart([...cues, ...extra]), created };
}

/**
 * Split text into two parts: at `caret` when it is strictly inside the text, else at the line break nearest
 * to `ratio`, else at the word boundary nearest to `ratio`. Whitespace at the cut is trimmed.
 */
export function splitText(text: string, caret: number | null, ratio = 0.5): [string, string] {
  const cut = (at: number): [string, string] => [text.slice(0, at).replace(/\s+$/, ''), text.slice(at).replace(/^\s+/, '')];
  if (caret !== null && caret > 0 && caret < text.length) return cut(caret);
  const target = text.length * Math.min(1, Math.max(0, ratio));
  const nearest = (re: RegExp): number | null => {
    let best: number | null = null;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const at = m.index;
      if (at <= 0 || at >= text.length) continue;
      if (best === null || Math.abs(at - target) < Math.abs(best - target)) best = at;
    }
    return best;
  };
  const lineBreak = nearest(/\r?\n/g);
  if (lineBreak !== null) return cut(lineBreak);
  const space = nearest(/\s+/g);
  if (space !== null) return cut(space);
  return [text, ''];
}

/**
 * Split a cue at time `at` (used when strictly inside the cue with MIN_DURATION on both sides; otherwise at the
 * midpoint). Returns null when the cue is too short to split.
 */
export function splitCue(cues: readonly Cue[], id: string, at: number | null, caret: number | null): { cues: Cue[]; firstId: string; secondId: string } | null {
  const index = cues.findIndex(c => c.id === id);
  if (index === -1) return null;
  const cue = cues[index];
  if (cue.end - cue.start < MIN_DURATION * 2) return null;
  const inside = at !== null && at >= cue.start + MIN_DURATION && at <= cue.end - MIN_DURATION;
  const point = Math.round(inside ? at : (cue.start + cue.end) / 2);
  const [a, b] = splitText(cue.text, caret, (point - cue.start) / (cue.end - cue.start));
  const first: Cue = { ...cue, end: point, text: a };
  const second: Cue = { ...cue, id: newId(), start: point, text: b, identifier: undefined };
  const next = cues.slice();
  next.splice(index, 1, first, second);
  return { cues: sortByStart(next), firstId: first.id, secondId: second.id };
}

/** Merge a cue with the following cue (in start order). Keeps the first cue's id and metadata. */
export function mergeWithNext(cues: readonly Cue[], id: string): { cues: Cue[]; id: string; removed: string } | null {
  const index = cues.findIndex(c => c.id === id);
  if (index === -1 || index === cues.length - 1) return null;
  const a = cues[index], b = cues[index + 1];
  const text = [a.text, b.text].filter(s => s.trim()).join('\n');
  const merged: Cue = { ...a, end: Math.max(a.end, b.end), text };
  const next = cues.slice();
  next.splice(index, 2, merged);
  return { cues: sortByStart(next), id: a.id, removed: b.id };
}

/**
 * Shift the given cues by delta ms. A negative delta is limited so no selected cue starts before 0
 * (the group keeps its internal spacing). Returns the applied delta.
 */
export function shiftByIds(cues: readonly Cue[], ids: ReadonlySet<string>, delta: number): { cues: Cue[]; applied: number } {
  let minStart = Infinity;
  for (const c of cues) if (ids.has(c.id) && c.start < minStart) minStart = c.start;
  if (minStart === Infinity) return { cues: cues as Cue[], applied: 0 };
  const applied = Math.round(Math.max(delta, -minStart));
  if (!applied) return { cues: cues as Cue[], applied: 0 };
  const next = cues.map(c => (ids.has(c.id) ? { ...c, start: c.start + applied, end: c.end + applied } : c));
  return { cues: sortByStart(next), applied };
}

/** Set start/end with validation: start >= 0 and end >= start + MIN_DURATION. Returns null when invalid. */
export function setTiming(cues: readonly Cue[], id: string, start: number, end: number): Cue[] | null {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end - start < MIN_DURATION) return null;
  return updateCue(cues, id, { start, end });
}

/** Greedy lane assignment so overlapping cues are drawn on separate rows. */
export function computeLanes(cues: readonly Cue[], maxLanes = 3): { lanes: Uint8Array; count: number } {
  const lanes = new Uint8Array(cues.length);
  const laneEnd: number[] = [];
  let count = cues.length ? 1 : 0;
  for (let i = 0; i < cues.length; i++) {
    let lane = laneEnd.findIndex(end => end <= cues[i].start);
    if (lane === -1) lane = laneEnd.length < maxLanes ? laneEnd.length : maxLanes - 1;
    laneEnd[lane] = Math.max(laneEnd[lane] ?? 0, cues[i].end);
    lanes[i] = lane;
    if (lane + 1 > count) count = lane + 1;
  }
  return { lanes, count };
}

/** Ids of cues that overlap a neighbour in time. */
export function overlappingIds(cues: readonly Cue[]): Set<string> {
  const out = new Set<string>();
  let maxEnd = -1, maxIdx = -1;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (maxIdx >= 0 && c.start < maxEnd) { out.add(c.id); out.add(cues[maxIdx].id); }
    if (c.end > maxEnd) { maxEnd = c.end; maxIdx = i; }
  }
  return out;
}
