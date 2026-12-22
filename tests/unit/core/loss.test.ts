import { describe, expect, it } from 'vitest';
import { parseSubtitle, analyzeLoss, convertSubtitle } from '../../../src/core';
import { fixture } from './helpers';

const codes = (r: { items: { code: string; count: number }[] }) => Object.fromEntries(r.items.map(i => [i.code, i.count]));

describe('analyzeLoss', () => {
  it('SRT → VTT is lossless for normal files', () => {
    const r = convertSubtitle(fixture('sample.srt'), 'vtt');
    expect(r.loss).toEqual({ target: 'vtt', items: [], lossless: true });
    expect(analyzeLoss(parseSubtitle(fixture('sample.srt')), 'json').lossless).toBe(true);
    expect(analyzeLoss(parseSubtitle(fixture('sample.srt')), 'ttml').lossless).toBe(true);
  });
  it('inline formatting is lost in SBV, TXT and CSV', () => {
    const doc = parseSubtitle(fixture('sample.srt'));
    for (const t of ['sbv', 'csv'] as const) expect(codes(analyzeLoss(doc, t))).toEqual({ 'inline-formatting': 1 });
    expect(codes(analyzeLoss(doc, 'txt'))).toEqual({ timing: 3, 'inline-formatting': 1 });
  });
  it('ASS → SRT reports styling, colors, positioning, karaoke, effects and notes', () => {
    const doc = parseSubtitle(fixture('sample.ass'));
    const r = analyzeLoss(doc, 'srt');
    expect(codes(r)).toEqual({ styling: 1, colors: 1, positioning: 2, karaoke: 1, effects: 2, voices: 1, notes: 1 });
    expect(r.lossless).toBe(false);
    expect(r.items.every(i => i.message.includes(String(i.count)))).toBe(true);
    expect(analyzeLoss(doc, 'ass').lossless).toBe(true);
  });
  it('timing precision is reported for ASS only when milliseconds are not centiseconds', () => {
    expect(analyzeLoss(parseSubtitle('1\n00:00:01,005 --> 00:00:02,000\nx'), 'ass').items.map(i => i.code)).toEqual(['timing-precision']);
    expect(analyzeLoss(parseSubtitle('1\n00:00:01,010 --> 00:00:02,000\nx'), 'ass').lossless).toBe(true);
  });
  it('VTT identifiers, voices, settings, notes, styles and regions', () => {
    const doc = parseSubtitle('WEBVTT\n\nSTYLE\n::cue{}\n\nREGION\nid:r\n\nNOTE n\n\nhello\n00:01.000 --> 00:02.000 line:0\n<v Ann>Hi\n\n00:03.000 --> 00:04.000\nok');
    expect(codes(analyzeLoss(doc, 'srt'))).toEqual({ positioning: 1, 'vtt-styles': 1, regions: 1, voices: 1, identifiers: 1, notes: 1 });
    expect(analyzeLoss(doc, 'vtt').lossless).toBe(true);
    expect(codes(analyzeLoss(doc, 'json'))).toEqual({ positioning: 1, 'vtt-styles': 1, regions: 1, notes: 1 });
  });
  it('font colors are kept for SRT/ASS/TTML and lost elsewhere', () => {
    const doc = parseSubtitle('1\n00:00:01,000 --> 00:00:02,000\n<font color="#ff0000">red</font>');
    expect(analyzeLoss(doc, 'srt').lossless).toBe(true);
    expect(analyzeLoss(doc, 'ass').lossless).toBe(true);
    expect(codes(analyzeLoss(doc, 'vtt'))).toEqual({ colors: 1 });
  });
  it('TTML regions and style references', () => {
    const doc = parseSubtitle(fixture('sample.ttml'));
    const c = codes(analyzeLoss(doc, 'srt'));
    expect(c.regions).toBe(4);
    expect(c.colors).toBe(1);
  });
});
