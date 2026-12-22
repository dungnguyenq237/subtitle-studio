import { describe, expect, it } from 'vitest';
import { alignCues, buildBilingual, exportForTranslation, importTranslation, translationRows, serializeSubtitle } from '../../../src/core';
import { cue } from './helpers';

const en = [cue(1000, 3000, 'Hello'), cue(4000, 6000, 'How are you?'), cue(10000, 12000, 'Only English')];
const vi = [cue(1100, 2900, 'Xin chào'), cue(4200, 6100, 'Bạn khỏe không?'), cue(7000, 8000, 'Chỉ tiếng Việt')];

describe('alignCues', () => {
  it('time mode: greatest overlap, unmatched rows kept chronologically', () => {
    const rows = alignCues(en, vi, { mode: 'time', toleranceMs: 300 });
    expect(rows).toEqual([
      { primary: 0, secondary: 0, deltaMs: 100 },
      { primary: 1, secondary: 1, deltaMs: 200 },
      { secondary: 2 },
      { primary: 2 }
    ]);
  });
  it('time mode: nearest start within tolerance when nothing overlaps', () => {
    const rows = alignCues([cue(1000, 1500, 'a')], [cue(1700, 2000, 'b')], { mode: 'time', toleranceMs: 800 });
    expect(rows).toEqual([{ primary: 0, secondary: 0, deltaMs: 700 }]);
    expect(alignCues([cue(1000, 1500, 'a')], [cue(1700, 2000, 'b')], { mode: 'time', toleranceMs: 100 })).toEqual([{ primary: 0 }, { secondary: 0 }]);
  });
  it('time mode: each secondary cue is used once', () => {
    const rows = alignCues([cue(0, 1000, 'a'), cue(1000, 2000, 'b')], [cue(500, 1900, 's')], { mode: 'time', toleranceMs: 0 });
    expect(rows).toEqual([{ primary: 0 }, { primary: 1, secondary: 0, deltaMs: 500 }]);
  });
  it('index mode', () => {
    expect(alignCues(en, vi.slice(0, 2), { mode: 'index', toleranceMs: 0 })).toEqual([
      { primary: 0, secondary: 0, deltaMs: 100 }, { primary: 1, secondary: 1, deltaMs: 200 }, { primary: 2 }
    ]);
  });
});

describe('buildBilingual', () => {
  it('joins texts in the chosen order using primary timing', () => {
    const rows = alignCues(en, vi, { mode: 'time', toleranceMs: 300 });
    const out = buildBilingual(en, vi, rows, { primaryFirst: true });
    expect(out.map(c => [c.start, c.end, c.text])).toEqual([
      [1000, 3000, 'Hello\nXin chào'], [4000, 6000, 'How are you?\nBạn khỏe không?'], [7000, 8000, 'Chỉ tiếng Việt'], [10000, 12000, 'Only English']
    ]);
    expect(buildBilingual(en, vi, rows, { primaryFirst: false })[0].text).toBe('Xin chào\nHello');
  });
  it('adds font colors only when requested', () => {
    const rows = alignCues(en, vi, { mode: 'index', toleranceMs: 0 });
    const out = buildBilingual(en, vi, rows, { primaryFirst: true, colors: { secondary: '#ffcc00' } });
    expect(out[0].text).toBe('Hello\n<font color="#FFCC00">Xin chào</font>');
    expect(serializeSubtitle(out, 'srt')).toContain('<font color="#FFCC00">Xin chào</font>');
    expect(serializeSubtitle(out, 'ass')).toContain('Hello\\N{\\c&H00CCFF&}Xin chào{\\c}');
    expect(serializeSubtitle(out, 'vtt')).toContain('Hello\nXin chào');
  });
});

describe('translation', () => {
  it('exports numbered text and JSON', () => {
    const src = [cue(0, 1000, 'Hello'), cue(1000, 2000, 'Two\nlines')];
    expect(exportForTranslation(src, 'txt')).toBe('[1]\nHello\n\n[2]\nTwo\nlines\n');
    expect(JSON.parse(exportForTranslation(src, 'json'))).toEqual({ version: 1, cues: [{ id: src[0].id, index: 1, text: 'Hello' }, { id: src[1].id, index: 2, text: 'Two\nlines' }] });
    expect(translationRows(src)[1]).toEqual({ id: src[1].id, index: 2, start: 1000, end: 2000, text: 'Two\nlines' });
  });
  it('imports numbered text, keeps timing and reports missing/extra', () => {
    const src = [cue(0, 1000, 'Hello'), cue(1000, 2000, 'Two\nlines'), cue(3000, 4000, 'Three')];
    const r = importTranslation(src, '[1]\nXin chào\n\n[2]\nHai\ndòng\n\n[9]\nThừa\n');
    expect(r.cues.map(c => [c.start, c.end, c.text])).toEqual([[0, 1000, 'Xin chào'], [1000, 2000, 'Hai\ndòng'], [3000, 4000, 'Three']]);
    expect(r.missing).toEqual([2]);
    expect(r.extra).toBe(1);
    expect(r.cues[0].id).toBe(src[0].id);
    expect(src[0].text).toBe('Hello');
  });
  it('imports JSON by id first, then index', () => {
    const src = [cue(0, 1000, 'A'), cue(1000, 2000, 'B')];
    const json = JSON.stringify({ version: 1, cues: [{ id: src[1].id, index: 1, text: 'bé' }, { index: 1, text: 'a' }] });
    const r = importTranslation(src, json);
    expect(r.cues.map(c => c.text)).toEqual(['a', 'bé']);
    expect(r.missing).toEqual([]);
  });
  it('imports plain blank-line separated text and inline [n] markers', () => {
    const src = [cue(0, 1000, 'A'), cue(1000, 2000, 'B')];
    expect(importTranslation(src, 'Một\n\nHai\n\nBa').cues.map(c => c.text)).toEqual(['Một', 'Hai']);
    expect(importTranslation(src, 'Một\n\nHai\n\nBa').extra).toBe(1);
    expect(importTranslation(src, '[1] Một\n[2] Hai').cues.map(c => c.text)).toEqual(['Một', 'Hai']);
  });
  it('round trip export → import is identity', () => {
    const src = [cue(0, 1000, '<i>Hi</i>'), cue(1000, 2000, 'Line\nbreak')];
    for (const f of ['txt', 'json'] as const) {
      expect(importTranslation(src, exportForTranslation(src, f)).cues.map(c => c.text)).toEqual(src.map(c => c.text));
    }
  });
});
