import { describe, expect, it } from 'vitest';
import {
  parseSubtitle, serializeSubtitle, shiftCues, SubtitleError, MESSAGES, convertSubtitle, detectIssues, removeTimestamps,
  qualityReport, MAX_CUES, detectFormat, analyzeLoss
} from '../../../src/core';
import { example, repoFile } from './helpers';

const codeOf = (fn: () => unknown): string | undefined => {
  try { fn(); } catch (e) { return e instanceof SubtitleError ? e.code : 'other'; }
  return undefined;
};

function bigSrt(n: number): string {
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const s = i * 2000;
    const f = (ms: number) => new Date(ms).toISOString().slice(11, 23).replace('.', ',');
    parts.push(`${i + 1}\n${f(s)} --> ${f(s + 1500)}\nLine number ${i + 1} with some text\nsecond line`);
  }
  return parts.join('\n\n') + '\n';
}

describe('legacy compatibility', () => {
  it('delay.srt shifted -2s matches delay-fixed.srt exactly', () => {
    const doc = parseSubtitle(example('delay.srt'));
    const shifted = shiftCues(doc.cues, -2000);
    expect(shifted.cues[0].start).toBe(4000);
    expect(shifted.cues[0].end).toBe(6500);
    expect(serializeSubtitle(shifted.cues, 'srt')).toBe(example('delay-fixed.srt'));
  });
  it('delay.srt serialized as VTT matches converted.vtt exactly', () => {
    expect(serializeSubtitle(parseSubtitle(example('delay.srt')).cues, 'vtt')).toBe(example('converted.vtt'));
  });
  it('legacy v1 inputs still parse', () => {
    expect(parseSubtitle('\uFEFFWEBVTT\n\nx\n00:01.100 --> 00:02.000 align:start\nHi').cues[0].start).toBe(1100);
    const src = '1\r\n00:00:01,000 --> 00:00:03,000\r\nXin chào <i>world</i>\r\nsecond line\r\n';
    const cues = parseSubtitle(src).cues;
    expect(parseSubtitle(serializeSubtitle(cues, 'vtt')).cues.map(c => [c.start, c.end, c.text])).toEqual(cues.map(c => [c.start, c.end, c.text]));
  });
});

describe('invalid input', () => {
  it('empty input', () => {
    expect(codeOf(() => parseSubtitle(''))).toBe('empty-input');
    expect(codeOf(() => parseSubtitle(' \n\t\uFEFF'))).toBe('empty-input');
    expect(codeOf(() => parseSubtitle('\uFEFF'))).toBe('empty-input');
  });
  it('nothing parseable', () => {
    expect(codeOf(() => parseSubtitle('1\n00:00:99,000 --> 00:00:03,000\nX'))).toBe('no-cues');
    expect(codeOf(() => parseSubtitle('WEBVTT\n\nNOTE only a note'))).toBe('no-cues');
    expect(codeOf(() => parseSubtitle('<tt xmlns="http://www.w3.org/ns/ttml"><body></body></tt>'))).toBe('no-cues');
    expect(codeOf(() => parseSubtitle('<?xml version="1.0"?><nottt/>', { format: 'ttml' }))).toBe('invalid-xml');
    expect(codeOf(() => parseSubtitle('x', { format: 'xyz' as never }))).toBe('unsupported-format');
  });
  it('strict mode throws with line numbers', () => {
    let err: SubtitleError | undefined;
    try { parseSubtitle('1\n00:00:01,000 --> 00:00:02,000\nok\n\nbroken block', { lenient: false }); } catch (e) { err = e as SubtitleError; }
    expect(err?.code).toBe('malformed-block');
    expect(err?.line).toBe(5);
  });
  it('caps the number of cues', () => {
    const n = MAX_CUES + 1;
    const text = Array.from({ length: n }, (_, i) => `[${String(Math.floor(i / 3600)).padStart(2, '0')}:${String(Math.floor(i / 60) % 60).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}] x`).join('\n');
    expect(codeOf(() => parseSubtitle(text))).toBe('too-many-cues');
  });
  it('summarizes floods of diagnostics', () => {
    const text = Array.from({ length: 300 }, (_, i) => `${i + 1}\n00:00:05,000 --> 00:00:01,000\nX`).join('\n\n');
    const doc = parseSubtitle(text);
    const neg = doc.diagnostics.filter(d => d.code === 'non-positive-duration');
    expect(neg).toHaveLength(100);
    expect(doc.diagnostics.find(d => d.code === 'more-diagnostics')?.params).toEqual({ count: 200, code: 'non-positive-duration' });
  });
});

describe('performance and pathological input', () => {
  it('parses and converts 20k cues quickly', () => {
    const text = bigSrt(20000);
    const t0 = performance.now();
    const doc = parseSubtitle(text);
    const vtt = serializeSubtitle(doc, 'vtt');
    const ass = serializeSubtitle(doc, 'ass');
    qualityReport(doc.cues);
    analyzeLoss(doc, 'ass');
    const elapsed = performance.now() - t0;
    expect(doc.cues).toHaveLength(20000);
    expect(vtt.length).toBeGreaterThan(0);
    expect(ass.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(3000);
  });
  it('repair detection on 20k cues is bounded', () => {
    const t0 = performance.now();
    detectIssues(bigSrt(20000));
    expect(performance.now() - t0).toBeLessThan(4000);
  });
  it('does not backtrack catastrophically on hostile lines', () => {
    const hostile = [
      '0'.repeat(50000) + ' --> ',
      '<'.repeat(50000),
      '{\\' + 'a'.repeat(50000),
      '1:'.repeat(30000),
      '[' + '0:'.repeat(20000),
      '&#'.repeat(30000),
      '<tt>' + '<span>'.repeat(5000) + 'x'
    ];
    for (const h of hostile) {
      const t0 = performance.now();
      try { parseSubtitle(h); } catch { /* expected */ }
      try { detectFormat(h); removeTimestamps(h); detectIssues(h); } catch { /* expected */ }
      expect(performance.now() - t0, h.slice(0, 10)).toBeLessThan(1500);
    }
  });
  it('convertSubtitle returns diagnostics and loss', () => {
    const r = convertSubtitle('1\n00:00:01,000 --> 00:00:02,000\n<i>x</i>', 'txt', { stripFormatting: true });
    expect(r.output).toBe('x\n');
    expect(r.loss.items.map(i => i.code)).toEqual(['timing', 'inline-formatting']);
  });
});

describe('message catalog', () => {
  it('core.json mirrors the engine message registry exactly', () => {
    const json = JSON.parse(repoFile('src/i18n/messages/en/core.json'));
    expect(json).toEqual(MESSAGES);
  });
  it('every emitted repair/quality/loss code has a message', () => {
    const kinds = ['missing-number', 'duplicate-number', 'timing-punctuation', 'extra-whitespace', 'duplicate-cue', 'empty-cue', 'unordered',
      'malformed-timestamp', 'overlap', 'invalid-duration', 'too-short', 'too-long', 'mojibake', 'broken-line-breaks'];
    for (const k of kinds) expect(MESSAGES).toHaveProperty([`repair.${k}`]);
    for (const k of ['cps', 'cpl', 'lines', 'short', 'long', 'gap', 'overlap', 'empty', 'wpm', 'unordered']) expect(MESSAGES).toHaveProperty([`quality.${k}`]);
    const placeholders = Object.values(MESSAGES).join(' ').match(/\{\w+\}/g) ?? [];
    expect(placeholders.every(p => /^\{(count|line|cue|value|fixed|max|format|entity|detail|code|duration|number|ms|limit)\}$/.test(p))).toBe(true);
  });
});
