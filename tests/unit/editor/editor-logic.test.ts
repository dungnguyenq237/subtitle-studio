import { describe, expect, it } from 'vitest';
import type { Cue } from '../../../src/core/types';
import { formatTime, parseTime, formatClock } from '../../../src/client/editor/time';
import { parseInline, plainText, lineStats } from '../../../src/client/editor/markup';
import {
  activeIndexes, computeLanes, duplicateCues, indexesInRange, insertSorted, mergeWithNext, newCueAt, overlappingIds,
  removeCues, setTiming, shiftByIds, sortByStart, splitCue, splitText, updateCue
} from '../../../src/client/editor/ops';
import { History } from '../../../src/client/editor/history';
import { findMatches, replaceAll, replaceMatch } from '../../../src/client/editor/search';
import { applyDrag, clampScale, hitZone, nearestSnap, snapCandidates, tickStep, zoomScroll } from '../../../src/client/editor/timeline-math';
import { buildBackup, parseBackup, validateBackup, MAX_CUES } from '../../../src/client/editor/backup';
import { computePeaks } from '../../../src/client/editor/waveform';

const cue = (id: string, start: number, end: number, text = id): Cue => ({ id, start, end, text });
const doc = (): Cue[] => [cue('a', 0, 1000), cue('b', 1000, 3000), cue('c', 2500, 4000), cue('d', 5000, 6000)];

describe('time', () => {
  it('formats and parses timecodes', () => {
    expect(formatTime(62_500)).toBe('00:01:02.500');
    expect(formatTime(3_723_004)).toBe('01:02:03.004');
    expect(parseTime('00:01:02,500')).toBe(62_500);
    expect(parseTime('1:02.5')).toBe(62_500);
    expect(parseTime('62.5')).toBe(62_500);
    expect(parseTime('1:02:03.04')).toBe(3_723_040);
    expect(parseTime('1:75')).toBeNull();
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('')).toBeNull();
    expect(formatClock(65_000)).toBe('1:05');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });
});

describe('markup', () => {
  it('only parses i/b/u and keeps everything else as text', () => {
    expect(parseInline('<i>Hi</i> <font color="red">x</font>')).toEqual([
      { type: 'i', children: [{ type: 'text', text: 'Hi' }] },
      { type: 'text', text: ' <font color="red">x</font>' }
    ]);
    expect(parseInline('a\nb')).toEqual([{ type: 'text', text: 'a' }, { type: 'br' }, { type: 'text', text: 'b' }]);
    expect(parseInline('stray </b> close')).toEqual([{ type: 'text', text: 'stray </b> close' }]);
    expect(parseInline('<b>open')).toEqual([{ type: 'b', children: [{ type: 'text', text: 'open' }] }]);
    expect(plainText('<i>a</i><script>')).toBe('a<script>');
    expect(lineStats('<i>abc</i>\nde')).toEqual({ lines: 2, maxLine: 3, chars: 5 });
  });
});

describe('ops', () => {
  it('sorts stably and finds active cues', () => {
    const cues = doc();
    expect(sortByStart(cues)).toBe(cues);
    expect(sortByStart([cues[2], cues[0]]).map(c => c.id)).toEqual(['a', 'c']);
    expect(activeIndexes(cues, 2600)).toEqual([1, 2]);
    expect(activeIndexes(cues, 1000)).toEqual([1]);
    expect(activeIndexes(cues, 4500)).toEqual([]);
    expect(indexesInRange(cues, 3500, 5500)).toEqual([2, 3]);
  });

  it('inserts, updates (re-sorting), removes and shares untouched objects', () => {
    const cues = doc();
    const ins = insertSorted(cues, cue('x', 4200, 4800));
    expect(ins.index).toBe(3);
    const moved = updateCue(ins.cues, 'a', { start: 7000, end: 8000 });
    expect(moved.map(c => c.id)).toEqual(['b', 'c', 'x', 'd', 'a']);
    expect(moved[0]).toBe(cues[1]);
    expect(removeCues(cues, new Set(['b', 'c'])).map(c => c.id)).toEqual(['a', 'd']);
  });

  it('creates new cues clipped before the next cue when there is room', () => {
    const cues = doc();
    expect(newCueAt(cues, 4000)).toMatchObject({ start: 4000, end: 5000 });
    expect(newCueAt(cues, 4900)).toMatchObject({ start: 4900, end: 6900 });
  });

  it('splits text at caret, line break, or nearest word', () => {
    expect(splitText('Hello there friend', 6)).toEqual(['Hello', 'there friend']);
    expect(splitText('Line one\nLine two', null)).toEqual(['Line one', 'Line two']);
    expect(splitText('one two three four', null, 0.5)).toEqual(['one two', 'three four']);
    expect(splitText('single', null)).toEqual(['single', '']);
  });

  it('splits a cue at the playhead or midpoint', () => {
    const cues = [cue('a', 0, 2000, 'one two')];
    const atPlayhead = splitCue(cues, 'a', 500, null)!;
    expect(atPlayhead.cues.map(c => [c.start, c.end, c.text])).toEqual([[0, 500, 'one'], [500, 2000, 'two']]);
    const mid = splitCue(cues, 'a', 5000, null)!;
    expect(mid.cues[0].end).toBe(1000);
    expect(splitCue([cue('s', 0, 150)], 's', 75, null)).toBeNull();
  });

  it('merges with the next cue and duplicates after the original', () => {
    const merged = mergeWithNext(doc(), 'b')!;
    expect(merged.cues.map(c => c.id)).toEqual(['a', 'b', 'd']);
    expect(merged.cues[1]).toMatchObject({ start: 1000, end: 4000, text: 'b\nc' });
    expect(mergeWithNext(doc(), 'd')).toBeNull();
    const dup = duplicateCues(doc(), new Set(['d']));
    expect(dup.cues[4]).toMatchObject({ start: 6000, end: 7000, text: 'd' });
  });

  it('shifts a group without going below zero', () => {
    const r = shiftByIds(doc(), new Set(['b', 'c']), -1500);
    expect(r.applied).toBe(-1000);
    expect(r.cues.find(c => c.id === 'b')!.start).toBe(0);
    expect(shiftByIds(doc(), new Set(['a']), -10).applied).toBe(0);
  });

  it('validates timing and computes lanes and overlaps', () => {
    expect(setTiming(doc(), 'a', 500, 550)).toBeNull();
    expect(setTiming(doc(), 'a', -1, 500)).toBeNull();
    expect(setTiming(doc(), 'a', 0, 900)![0].end).toBe(900);
    const lanes = computeLanes(doc());
    expect(Array.from(lanes.lanes)).toEqual([0, 0, 1, 0]);
    expect(lanes.count).toBe(2);
    expect([...overlappingIds(doc())].sort()).toEqual(['b', 'c']);
  });
});

describe('history', () => {
  it('undoes, redoes, coalesces and limits', () => {
    let now = 0;
    const h = new History<number>(0, { limit: 3, window: 1000, now: () => now });
    h.push(1, 'one');
    now = 100; h.push(2, 'typing', 'k');
    now = 500; h.push(3, 'typing', 'k');
    expect(h.size).toBe(2);
    expect(h.undo()).toEqual({ state: 1, label: 'typing' });
    expect(h.redo()).toEqual({ state: 3, label: 'typing' });
    now = 5000; h.push(4, 'typing', 'k');
    expect(h.size).toBe(3);
    h.push(5, 'x'); h.push(6, 'y');
    expect(h.size).toBe(3);
    h.undo(); h.undo(); h.undo();
    expect(h.canUndo).toBe(false);
    expect(h.state).toBe(3);
    h.push(9, 'new');
    expect(h.canRedo).toBe(false);
  });

  it('does not coalesce after seal()', () => {
    let now = 0;
    const h = new History<number>(0, { now: () => now });
    h.push(1, 't', 'k'); now = 10; h.seal(); h.push(2, 't', 'k');
    expect(h.size).toBe(2);
  });
});

describe('search', () => {
  const cues = [cue('a', 0, 1, 'Cat and cat'), cue('b', 1, 2, 'Dog')];
  it('finds literal matches with case options', () => {
    expect(findMatches(cues, 'cat', false)).toHaveLength(2);
    expect(findMatches(cues, 'cat', true)).toEqual([{ id: 'a', index: 0, from: 8, to: 11 }]);
    expect(findMatches(cues, 'a.d', false)).toHaveLength(0);
  });
  it('replaces one and all', () => {
    const m = findMatches(cues, 'cat', false)[0];
    expect(replaceMatch(cues, m, 'Bird', 'cat', false)![0].text).toBe('Bird and cat');
    const all = replaceAll(cues, 'cat', 'fox', false);
    expect(all.count).toBe(2);
    expect(all.cues[0].text).toBe('fox and fox');
    expect(all.cues[1]).toBe(cues[1]);
  });
});

describe('timeline math', () => {
  it('drags, resizes and snaps', () => {
    expect(applyDrag({ mode: 'move', start: 1000, end: 2000, delta: 480 })).toEqual({ start: 1480, end: 2480, snapped: null });
    expect(applyDrag({ mode: 'move', start: 1000, end: 2000, delta: -5000 })).toMatchObject({ start: 0, end: 1000 });
    expect(applyDrag({ mode: 'move', start: 1000, end: 2000, delta: 950, snap: { points: [3000], threshold: 100 } })).toMatchObject({ start: 2000, end: 3000, snapped: 3000 });
    expect(applyDrag({ mode: 'start', start: 1000, end: 2000, delta: 2000 })).toMatchObject({ start: 1900, end: 2000 });
    expect(applyDrag({ mode: 'end', start: 1000, end: 2000, delta: -50, snap: { points: [1960], threshold: 30 } })).toMatchObject({ end: 1960, snapped: 1960 });
    expect(nearestSnap(100, [50, 120, 300], 30)).toBe(120);
    expect(snapCandidates(doc(), new Set(['b']), 0, 4500, [42])).toEqual([42, 0, 1000, 2500, 4000]);
  });
  it('zoom, ticks and hit zones', () => {
    expect(clampScale(10_000, 60_000)).toBe(600);
    expect(clampScale(0.1, 60_000)).toBe(2);
    expect(zoomScroll(0, 100, 100, 200)).toBe(100);
    expect(tickStep(100).major).toBe(1000);
    expect(hitZone(2, 100, 7)).toBe('start');
    expect(hitZone(97, 100, 7)).toBe('end');
    expect(hitZone(50, 100, 7)).toBe('move');
  });
});

describe('project backups', () => {
  const valid = { name: 'Demo', format: 'srt' as const, cues: [cue('a', 0, 1000, 'Hi')], meta: {}, settings: { autosave: true } };
  it('round-trips and regenerates ids', () => {
    const backup = buildBackup(valid);
    expect(backup.app).toBe('subtitle-studio');
    expect('id' in backup.cues[0]).toBe(false);
    const r = parseBackup(JSON.stringify(backup));
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.value.cues[0]).toMatchObject({ start: 0, end: 1000, text: 'Hi' }); expect(r.value.cues[0].id).not.toBe('a'); }
  });
  it('rejects malformed backups with reason codes', () => {
    const code = (v: unknown) => { const r = validateBackup(v); return r.ok ? 'ok' : r.error.code; };
    expect(parseBackup('{').ok).toBe(false);
    expect(code({ app: 'other' })).toBe('app');
    expect(code({ app: 'subtitle-studio', version: 2 })).toBe('version');
    expect(code({ app: 'subtitle-studio', version: 1, name: '', cues: [] })).toBe('name');
    expect(code({ app: 'subtitle-studio', version: 1, name: 'x', cues: [{ start: 5, end: 1, text: '' }] })).toBe('cueTime');
    expect(code({ app: 'subtitle-studio', version: 1, name: 'x', cues: [{ start: 0, end: 1, text: 5 }] })).toBe('cueText');
    expect(code({ app: 'subtitle-studio', version: 1, name: 'x', cues: [], settings: { preview: { size: 999 } } })).toBe('field');
    expect(code({ app: 'subtitle-studio', version: 1, name: 'x', cues: new Array(MAX_CUES + 1).fill({ start: 0, end: 1, text: '' }) })).toBe('tooMany');
    expect(code({ app: 'subtitle-studio', version: 1, name: 'x', cues: [], meta: { ass: { scriptInfo: {}, styles: [{}] } } })).toBe('field');
  });
});

describe('waveform peaks', () => {
  it('reduces samples to normalized peaks', () => {
    const ch = new Float32Array([0, 0.5, -1, 0.25, 0, 0, 0.1, -0.2]);
    expect(Array.from(computePeaks([ch], 4, 2))).toEqual([0.5, 1, 0, 0.2].map(v => Math.fround(v)));
  });
});
