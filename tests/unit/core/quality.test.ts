import { describe, expect, it } from 'vitest';
import { qualityReport, charactersPerSecond, DEFAULT_THRESHOLDS } from '../../../src/core';
import { cue } from './helpers';

describe('quality', () => {
  it('CPS ignores markup and line breaks', () => {
    expect(charactersPerSecond(cue(0, 2000, '<i>Hello</i>\nworld'))).toBe(5);
    expect(charactersPerSecond(cue(0, 1000, '你好🎬'))).toBe(3);
    expect(charactersPerSecond(cue(1000, 1000, 'x'))).toBe(0);
  });
  it('reports metrics and per-cue issues', () => {
    const cues = [
      cue(0, 1000, 'Way too fast to read here'),
      cue(1050, 1500, 'Short'),
      cue(1400, 9000, 'A line that is definitely longer than forty-two characters wide\nline 2\nline 3'),
      cue(9500, 10500, ''),
      cue(9000, 9600, 'Back')
    ];
    const r = qualityReport(cues);
    expect(r.totalCues).toBe(5);
    expect(r.totalDurationMs).toBe(10500);
    expect(r.overlaps).toBe(1);
    expect(r.emptyCues).toBe(1);
    expect(r.longest).toEqual({ cueIndex: 2, durationMs: 7600 });
    expect(r.shortest).toEqual({ cueIndex: 1, durationMs: 450 });
    expect(r.maxLinesPerCue).toBe(3);
    expect(r.maxLineLength).toBe(63);
    const by = (k: string) => r.issues.filter(i => i.kind === k).map(i => i.cueIndex);
    expect(by('cps')).toEqual([0]);
    expect(by('wpm')).toEqual([0]);
    expect(by('gap')).toEqual([1]);
    expect(by('short')).toEqual([1, 4]);
    expect(by('overlap')).toEqual([2]);
    expect(by('cpl')).toEqual([2]);
    expect(by('lines')).toEqual([2]);
    expect(by('long')).toEqual([2]);
    expect(by('empty')).toEqual([3]);
    expect(by('unordered')).toEqual([4]);
    const overlap = r.issues.find(i => i.kind === 'overlap')!;
    expect(overlap.value).toBe(100);
    const short = r.issues.find(i => i.kind === 'short')!;
    expect(short).toMatchObject({ value: 450, limit: 833 });
    expect(short.message).toBe('Cue 2: shown for 450 ms (minimum 833).');
    expect(r.thresholds).toEqual(DEFAULT_THRESHOLDS);
  });
  it('thresholds are configurable', () => {
    const r = qualityReport([cue(0, 1000, 'abcdefghij')], { maxCps: 5, maxCpl: 8 });
    expect(r.issues.map(i => i.kind).sort()).toEqual(['cpl', 'cps']);
    expect(r.thresholds.maxCps).toBe(5);
    expect(r.averageCps).toBe(10);
  });
});
