import type { Cue, MergeConflict, MergeInput, MergeMode } from './types';
import { cloneCue, MAX_CUES } from './cues';
import { createCueId } from './ids';
import { subtitleError } from './messages';

const MAX_CONFLICTS = 10_000;

function fresh(c: Cue, shift: number): Cue {
  const cue = cloneCue(c);
  cue.id = createCueId();
  delete cue.identifier;
  cue.start = Math.max(0, c.start + shift);
  cue.end = Math.max(cue.start, c.end + shift);
  return cue;
}

/**
 * sequential: each file's timeline starts after the previous files' last end + gapMs (plus its own offset).
 * timeline: all files on one timeline (offsets applied), stably sorted. Conflicts = overlaps between files.
 */
export function mergeSubtitles(inputs: MergeInput[], mode: MergeMode, options: { gapMs?: number } = {}): { cues: Cue[]; conflicts: MergeConflict[] } {
  const gap = Math.max(0, Math.round(options.gapMs ?? 0)) || 0;
  const tagged: { cue: Cue; src: number; order: number }[] = [];
  let cursor = 0;
  let order = 0;
  inputs.forEach((input, src) => {
    const offset = Math.round(input.offset ?? 0) || 0;
    const base = mode === 'sequential' && src > 0 ? cursor + gap : 0;
    const sorted = input.cues.map((c, i) => ({ c, i })).sort((a, b) => a.c.start - b.c.start || a.i - b.i);
    for (const { c } of sorted) {
      if (tagged.length >= MAX_CUES) throw subtitleError('too-many-cues', { max: MAX_CUES });
      const cue = fresh(c, base + offset);
      tagged.push({ cue, src, order: order++ });
      if (mode === 'sequential') cursor = Math.max(cursor, cue.end);
    }
    if (mode === 'sequential' && !input.cues.length) cursor = Math.max(cursor, base);
  });
  tagged.sort((a, b) => a.cue.start - b.cue.start || a.order - b.order);
  const cues = tagged.map(t => t.cue);
  const conflicts: MergeConflict[] = [];
  const active: number[] = [];
  for (let j = 0; j < tagged.length && conflicts.length < MAX_CONFLICTS; j++) {
    const cj = tagged[j];
    for (let k = active.length - 1; k >= 0; k--) if (tagged[active[k]].cue.end <= cj.cue.start) active.splice(k, 1);
    for (const a of active) {
      const ca = tagged[a];
      if (ca.src !== cj.src) {
        const overlapMs = Math.min(ca.cue.end, cj.cue.end) - cj.cue.start;
        if (overlapMs > 0) conflicts.push({ a, b: j, overlapMs });
      }
    }
    if (active.length < 1000) active.push(j);
  }
  return { cues, conflicts };
}

