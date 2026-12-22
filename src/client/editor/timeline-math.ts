/** Timeline geometry, snapping and drag maths (pure). Scale is pixels per second. */
import type { Cue } from '../../core';
import { MIN_DURATION } from './ops';

export const MIN_SCALE = 2;       // px per second (very zoomed out)
export const MAX_SCALE = 600;     // px per second (frame-level detail)
/** Browsers cap element widths (~17–33 million px); stay well below. */
export const MAX_CONTENT_PX = 8_000_000;

export type DragMode = 'move' | 'start' | 'end';

export function clampScale(scale: number, durationMs: number): number {
  const maxByWidth = durationMs > 0 ? MAX_CONTENT_PX / (durationMs / 1000) : MAX_SCALE;
  return Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE, Math.max(MIN_SCALE, maxByWidth));
}

export const msToPx = (ms: number, scale: number): number => (ms / 1000) * scale;
export const pxToMs = (px: number, scale: number): number => (px / scale) * 1000;

/** Keep the time under `anchorPx` (relative to the viewport) fixed while zooming. Returns new scrollLeft. */
export function zoomScroll(scrollLeft: number, anchorPx: number, oldScale: number, newScale: number): number {
  const t = pxToMs(scrollLeft + anchorPx, oldScale);
  return Math.max(0, msToPx(t, newScale) - anchorPx);
}

const STEPS = [100, 200, 500, 1000, 2000, 5000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000];

/** Major tick step (ms) such that labels are at least `minLabelPx` apart, and a minor subdivision. */
export function tickStep(scale: number, minLabelPx = 84): { major: number; minor: number } {
  const major = STEPS.find(s => msToPx(s, scale) >= minLabelPx) ?? STEPS[STEPS.length - 1];
  const idx = STEPS.indexOf(major);
  let minor = major / 5;
  if (idx > 0 && msToPx(STEPS[idx - 1], scale) >= 12) minor = STEPS[idx - 1];
  if (msToPx(minor, scale) < 6) minor = major;
  return { major, minor };
}

/** Nearest candidate within threshold, or null. */
export function nearestSnap(value: number, candidates: readonly number[], threshold: number): number | null {
  let best: number | null = null, dist = threshold + 1;
  for (const c of candidates) { const d = Math.abs(c - value); if (d <= threshold && d < dist) { best = c; dist = d; } }
  return best;
}

/** Boundaries of other cues near [from, to] plus extra points (playhead). Excludes cues in `exclude`. */
export function snapCandidates(cues: readonly Cue[], exclude: ReadonlySet<string>, from: number, to: number, extra: number[] = []): number[] {
  const out = [...extra];
  for (const c of cues) {
    if (c.end < from) continue;
    if (c.start > to) break; // sorted by start
    if (exclude.has(c.id)) continue;
    out.push(c.start, c.end);
  }
  return out;
}

export interface DragInput {
  mode: DragMode;
  start: number;
  end: number;
  delta: number;
  /** Snap targets (ms) and threshold (ms); omit to disable snapping. */
  snap?: { points: readonly number[]; threshold: number };
  maxTime?: number;
}

/** New [start, end] for a drag; integer ms, start >= 0, duration >= MIN_DURATION. */
export function applyDrag(input: DragInput): { start: number; end: number; snapped: number | null } {
  const { mode, start, end, snap } = input;
  const delta = Math.round(input.delta);
  const max = input.maxTime ?? Number.MAX_SAFE_INTEGER;
  const duration = end - start;
  let snapped: number | null = null;
  if (mode === 'move') {
    let s = start + delta;
    if (snap) {
      const a = nearestSnap(s, snap.points, snap.threshold);
      const b = nearestSnap(s + duration, snap.points, snap.threshold);
      const da = a === null ? Infinity : Math.abs(a - s);
      const db = b === null ? Infinity : Math.abs(b - (s + duration));
      if (a !== null && da <= db) { s = a; snapped = a; } else if (b !== null) { s = b - duration; snapped = b; }
    }
    s = Math.min(Math.max(0, s), Math.max(0, max - duration));
    return { start: Math.round(s), end: Math.round(s + duration), snapped };
  }
  if (mode === 'start') {
    let s = start + delta;
    if (snap) { const p = nearestSnap(s, snap.points, snap.threshold); if (p !== null) { s = p; snapped = p; } }
    s = Math.min(Math.max(0, s), end - MIN_DURATION);
    return { start: Math.round(s), end, snapped: snapped === s ? snapped : null };
  }
  let e = end + delta;
  if (snap) { const p = nearestSnap(e, snap.points, snap.threshold); if (p !== null) { e = p; snapped = p; } }
  e = Math.min(Math.max(e, start + MIN_DURATION), max);
  return { start, end: Math.round(e), snapped: snapped === e ? snapped : null };
}

/** Which part of a block a pointer hit, given the offset inside the block and its width. */
export function hitZone(offsetPx: number, widthPx: number, handlePx: number): DragMode {
  const h = Math.min(handlePx, widthPx / 3);
  if (offsetPx <= h) return 'start';
  if (offsetPx >= widthPx - h) return 'end';
  return 'move';
}
