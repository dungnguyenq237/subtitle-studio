import { describe, expect, it } from 'vitest';
import { detectIssues, repairSubtitle, parseSubtitle, type RepairKind } from '../../../src/core';
import { fixture } from './helpers';

const SAFE: RepairKind[] = ['missing-number', 'duplicate-number', 'timing-punctuation', 'extra-whitespace', 'duplicate-cue', 'unordered', 'broken-line-breaks'];
const kinds = (issues: { kind: string }[]) => [...new Set(issues.map(i => i.kind))].sort();

describe('detectIssues', () => {
  it('finds structural and timing problems in raw SRT', () => {
    const issues = detectIssues(fixture('broken.srt'));
    expect(kinds(issues)).toEqual(['broken-line-breaks', 'duplicate-number', 'extra-whitespace', 'missing-number', 'overlap', 'timing-punctuation'].sort());
    const punct = issues.filter(i => i.kind === 'timing-punctuation');
    expect(punct.map(i => i.line)).toEqual([2, 6, 10]);
    expect(punct[0].params?.fixed).toBe('00:00:01,000 --> 00:00:02,000');
    expect(issues.find(i => i.kind === 'overlap')?.safe).toBe(false);
    expect(issues.find(i => i.kind === 'timing-punctuation')?.safe).toBe(true);
  });
  it('detects lone CR, mojibake, empty, duplicate and invalid duration cues', () => {
    const text = '1\r00:00:01,000 --> 00:00:02,000\rTiáº¿ng Viá»‡t\r\r2\r00:00:01,000 --> 00:00:02,000\rTiáº¿ng Viá»‡t\r\r3\r00:00:05,000 --> 00:00:04,000\rX\r\r4\r00:00:06,000 --> 00:00:07,000\r';
    const k = kinds(detectIssues(text));
    expect(k).toEqual(expect.arrayContaining(['broken-line-breaks', 'mojibake', 'duplicate-cue', 'invalid-duration', 'empty-cue']));
  });
});

describe('repairSubtitle', () => {
  it('applies only safe fixes when only safe kinds are listed', () => {
    const r = repairSubtitle(fixture('broken.srt'), { fix: SAFE });
    expect(r.output).toBe(
      '1\n00:00:01,000 --> 00:00:02,000\nFirst\n\n' +
      '2\n00:00:03,000 --> 00:00:04,000\nSecond\n\n' +
      '3\n00:00:05,000 --> 00:00:06,000\nThird\n\n' +
      '4\n00:00:07,000 --> 00:00:09,000\nFourth overlaps\n\n' +
      '5\n00:00:08,000 --> 00:00:10,000\nGlued text here\n'
    );
    expect(kinds(r.applied)).toEqual(['broken-line-breaks', 'duplicate-number', 'extra-whitespace', 'missing-number', 'timing-punctuation'].sort());
    expect(kinds(r.remaining)).toEqual(['overlap']);
    expect(r.cues).toHaveLength(5);
    expect(parseSubtitle(r.output).diagnostics.map(d => d.code)).toEqual(['overlap']);
  });
  it('unsafe fixes need to be listed explicitly', () => {
    const r = repairSubtitle(fixture('broken.srt'), { fix: [...SAFE, 'overlap'] });
    expect(r.output).toContain('4\n00:00:07,000 --> 00:00:08,000\nFourth overlaps');
    expect(r.remaining).toEqual([]);
  });
  it('nothing listed → output keeps the source content', () => {
    const src = fixture('broken.srt');
    const r = repairSubtitle(src, { fix: [] });
    expect(r.output).toBe(src.endsWith('\n') ? src : src + '\n');
    expect(r.applied).toEqual([]);
  });
  it('sorts unordered cues and removes exact duplicates (safe)', () => {
    const src = '1\n00:00:05,000 --> 00:00:06,000\nB\n\n2\n00:00:01,000 --> 00:00:02,000\nA\n\n3\n00:00:01,000 --> 00:00:02,000\nA\n';
    const r = repairSubtitle(src, { fix: SAFE });
    expect(r.output).toBe('1\n00:00:01,000 --> 00:00:02,000\nA\n\n2\n00:00:05,000 --> 00:00:06,000\nB\n');
  });
  it('empty cues, durations and mojibake are unsafe', () => {
    const src = '1\n00:00:01,000 --> 00:00:01,200\nTiáº¿ng\n\n2\n00:00:03,000 --> 00:00:02,500\nX\n\n3\n00:00:05,000 --> 00:00:20,000\nLong\n\n4\n00:00:21,000 --> 00:00:22,000\n';
    const safeOnly = repairSubtitle(src, { fix: SAFE });
    expect(safeOnly.output).toContain('Tiáº¿ng');
    expect(safeOnly.cues).toHaveLength(4);
    const all = repairSubtitle(src, { fix: [...SAFE, 'empty-cue', 'invalid-duration', 'too-short', 'too-long', 'mojibake'], minDurationMs: 1000, maxDurationMs: 6000 });
    expect(all.output).toBe(
      '1\n00:00:01,000 --> 00:00:02,000\nTiếng\n\n' +
      '2\n00:00:02,500 --> 00:00:03,500\nX\n\n' +
      '3\n00:00:05,000 --> 00:00:11,000\nLong\n'
    );
  });
  it('never deletes ambiguous text: orphan text is kept, unreadable timings stay verbatim', () => {
    const src = '1\n00:00:01,000 --> 00:00:02,000\nLine one\n\nstray continuation\n\n2\n00:00:aa,000 --> 00:00:04,000\nKept text\n';
    const r = repairSubtitle(src, { fix: SAFE.filter(k => k !== 'broken-line-breaks') });
    expect(r.output).toContain('stray continuation');
    expect(r.output).toContain('00:00:aa,000 --> 00:00:04,000\nKept text');
    expect(kinds(r.remaining)).toEqual(expect.arrayContaining(['broken-line-breaks', 'malformed-timestamp']));
    const merged = repairSubtitle(src, { fix: SAFE });
    expect(merged.output).toContain('Line one\nstray continuation');
  });
  it('recoverable malformed timestamps are fixed only when listed', () => {
    const src = '1\n00:00:01,5 --> 00:00:03,000\nShort fraction\n';
    expect(detectIssues(src).find(i => i.kind === 'malformed-timestamp')?.safe).toBe(false);
    expect(repairSubtitle(src, { fix: SAFE }).output).toBe(src);
    expect(repairSubtitle(src, { fix: ['malformed-timestamp'] }).output).toBe('1\n00:00:01,500 --> 00:00:03,000\nShort fraction\n');
  });
  it('repairs WebVTT in place and keeps header blocks', () => {
    const src = 'WEBVTT\n\nNOTE keep me\n\n00:00:05.000 --> 00:00:06.000  \nB\n\n00:00:01,000 --> 00:00:02.000\nA\n';
    const r = repairSubtitle(src, { fix: SAFE });
    expect(r.output).toBe('WEBVTT\n\nNOTE keep me\n\n00:00:01.000 --> 00:00:02.000\nA\n\n00:00:05.000 --> 00:00:06.000\nB\n');
  });
  it('repairs ASS at cue level and outputs ASS', () => {
    const src = fixture('sample.ass').replace('Dialogue: 0,0:00:04.00,0:00:05.00', 'Dialogue: 0,0:00:03.00,0:00:05.00');
    expect(kinds(detectIssues(src))).toContain('overlap');
    const r = repairSubtitle(src, { fix: ['overlap'] });
    expect(r.output).toContain('[Script Info]');
    expect(r.output).toContain('Dialogue: 0,0:00:01.00,0:00:03.00,Default,Bob');
  });
});
