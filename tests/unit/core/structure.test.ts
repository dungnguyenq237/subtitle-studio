import { describe, expect, it } from 'vitest';
import { mergeSubtitles, splitSubtitles, sortCues, SubtitleError } from '../../../src/core';
import { cue } from './helpers';

const a = [cue(1000, 2000, 'a1'), cue(3000, 4000, 'a2')];
const b = [cue(500, 1500, 'b1'), cue(2500, 3500, 'b2')];

describe('mergeSubtitles', () => {
  it('sequential: next file starts after previous end + gap, plus offsets', () => {
    const r = mergeSubtitles([{ cues: a }, { cues: b, offset: 100 }], 'sequential', { gapMs: 1000 });
    expect(r.cues.map(c => [c.start, c.end, c.text])).toEqual([
      [1000, 2000, 'a1'], [3000, 4000, 'a2'], [5600, 6600, 'b1'], [7600, 8600, 'b2']
    ]);
    expect(r.conflicts).toEqual([]);
    expect(new Set(r.cues.map(c => c.id)).size).toBe(4);
    expect(r.cues.some(c => a.includes(c))).toBe(false);
  });
  it('timeline: sorted, stable, with cross-file conflicts', () => {
    const r = mergeSubtitles([{ cues: a }, { cues: b }], 'timeline');
    expect(r.cues.map(c => c.text)).toEqual(['b1', 'a1', 'b2', 'a2']);
    expect(r.conflicts).toEqual([{ a: 0, b: 1, overlapMs: 500 }, { a: 2, b: 3, overlapMs: 500 }]);
  });
  it('timeline: identical starts keep input order; same-file overlaps are not conflicts', () => {
    const r = mergeSubtitles([{ cues: [cue(0, 1000, 'x'), cue(500, 900, 'x2')] }, { cues: [cue(0, 1000, 'y')] }], 'timeline');
    expect(r.cues.map(c => c.text)).toEqual(['x', 'y', 'x2']);
    expect(r.conflicts.map(c => [c.a, c.b])).toEqual([[0, 1], [1, 2]]);
  });
});

describe('splitSubtitles', () => {
  const cues = [cue(0, 1000, '1'), cue(2000, 4000, '2'), cue(4500, 6000, '3'), cue(7000, 8000, '4'), cue(9000, 9500, '5')];
  const texts = (parts: { text: string }[][]) => parts.map(p => p.map(c => c.text));
  it('by time: straddling cues stay in the part where they start', () => {
    const parts = splitSubtitles(cues, { by: 'time', at: [3000, 7000] });
    expect(texts(parts)).toEqual([['1', '2'], ['3'], ['4', '5']]);
    expect(parts[0][1].end).toBe(4000);
  });
  it('by time with reset subtracts the split point', () => {
    const parts = splitSubtitles(cues, { by: 'time', at: [3000, 7000] }, { resetTimestamps: true });
    expect(parts.map(p => p.map(c => [c.start, c.end]))).toEqual([[[0, 1000], [2000, 4000]], [[1500, 3000]], [[0, 1000], [2000, 2500]]]);
    expect(cues[2].start).toBe(4500);
  });
  it('by cue numbers, duration and count', () => {
    expect(texts(splitSubtitles(cues, { by: 'cue', at: [3, 5] }))).toEqual([['1', '2'], ['3', '4'], ['5']]);
    expect(texts(splitSubtitles(cues, { by: 'duration', every: 5000 }))).toEqual([['1', '2', '3'], ['4', '5']]);
    expect(texts(splitSubtitles(cues, { by: 'count', parts: 2 }))).toEqual([['1', '2', '3'], ['4', '5']]);
    const reset = splitSubtitles(cues, { by: 'cue', at: [3] }, { resetTimestamps: true });
    expect(reset[1].map(c => c.start)).toEqual([0, 2500, 4500]);
    expect(reset[0][0].start).toBe(0);
  });
  it('validates specs', () => {
    expect(() => splitSubtitles(cues, { by: 'duration', every: 0 })).toThrow(SubtitleError);
    expect(() => splitSubtitles(cues, { by: 'count', parts: 0 })).toThrow(SubtitleError);
  });
  it('sortCues is stable and deep-cloned', () => {
    const src = [cue(5, 6, 'b', { ass: { layer: 1 } }), cue(1, 2, 'a'), cue(5, 7, 'c')];
    const sorted = sortCues(src);
    expect(sorted.map(c => c.text)).toEqual(['a', 'b', 'c']);
    expect(sorted[1].ass).not.toBe(src[0].ass);
    expect(sorted[1].ass).toEqual(src[0].ass);
  });
});
