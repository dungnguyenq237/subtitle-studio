import { describe, expect, it } from 'vitest';
import { shiftCues, driftTransform, applyTransform, parseFrameRate, convertFrameRate, SubtitleError, FRAME_RATES } from '../../../src/core';
import { cue } from './helpers';

const cues = [cue(1000, 2000, 'a'), cue(3000, 4000, 'b'), cue(5000, 6000, 'c')];

describe('shiftCues', () => {
  it('shifts all cues and keeps ids, never mutating input', () => {
    const r = shiftCues(cues, 1500);
    expect(r.cues.map(c => [c.start, c.end])).toEqual([[2500, 3500], [4500, 5500], [6500, 7500]]);
    expect(r.cues[0].id).toBe(cues[0].id);
    expect(cues[0].start).toBe(1000);
  });
  it('shifts only a range', () => {
    const r = shiftCues(cues, 500, { range: [1, 2] });
    expect(r.cues.map(c => c.start)).toEqual([1000, 3500, 5500]);
  });
  it('clamps starts and drops cues that end at or before zero', () => {
    const r = shiftCues(cues, -1500);
    expect(r.cues.map(c => [c.start, c.end])).toEqual([[0, 500], [1500, 2500], [3500, 4500]]);
    expect(r.clamped).toBe(1);
    const r2 = shiftCues(cues, -2000);
    expect(r2.dropped).toBe(1);
    expect(r2.cues).toHaveLength(2);
  });
  it('drop and error modes', () => {
    expect(shiftCues(cues, -1500, { negative: 'drop' }).dropped).toBe(1);
    expect(() => shiftCues(cues, -1500, { negative: 'error' })).toThrow(SubtitleError);
    try { shiftCues(cues, -1500, { negative: 'error' }); } catch (e) { expect((e as SubtitleError).code).toBe('negative-time'); }
  });
  it('rejects non-finite offsets', () => {
    expect(() => shiftCues(cues, Number.NaN)).toThrow(SubtitleError);
  });
});

describe('drift', () => {
  it('maps both reference points exactly', () => {
    const points = { firstOriginal: 61234, firstTarget: 60000, lastOriginal: 5423987, lastTarget: 5400321 };
    const t = driftTransform(points);
    const out = applyTransform([cue(61234, 62000, 'x'), cue(5423987, 5425000, 'y')], t);
    expect(out[0].start).toBe(60000);
    expect(out[1].start).toBe(5400321);
  });
  it('maps reference points exactly across many random cases', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 500; k++) {
      const fo = Math.round(rnd() * 1e6), lo = fo + 1 + Math.round(rnd() * 1e7);
      const ft = Math.round(rnd() * 1e6), lt = ft + 1 + Math.round(rnd() * 1e7);
      const t = driftTransform({ firstOriginal: fo, firstTarget: ft, lastOriginal: lo, lastTarget: lt });
      const [a, b] = applyTransform([cue(fo, fo + 1, ''), cue(lo, lo + 1, '')], t);
      expect(a.start).toBe(ft);
      expect(b.start).toBe(lt);
    }
  });
  it('rejects degenerate points', () => {
    expect(() => driftTransform({ firstOriginal: 1000, firstTarget: 0, lastOriginal: 1000, lastTarget: 5000 })).toThrow(SubtitleError);
    expect(() => driftTransform({ firstOriginal: 1000, firstTarget: 5000, lastOriginal: 2000, lastTarget: 1000 })).toThrow(/reference points/);
  });
});

describe('frame rates', () => {
  it('parses decimals, fractions and NTSC aliases', () => {
    expect(parseFrameRate('23.976')).toEqual({ num: 24000, den: 1001 });
    expect(parseFrameRate('23.98')).toEqual({ num: 24000, den: 1001 });
    expect(parseFrameRate('29.97')).toEqual({ num: 30000, den: 1001 });
    expect(parseFrameRate('59.94 fps')).toEqual({ num: 60000, den: 1001 });
    expect(parseFrameRate('47.952')).toEqual({ num: 48000, den: 1001 });
    expect(parseFrameRate('119.88')).toEqual({ num: 120000, den: 1001 });
    expect(parseFrameRate('24000/1001')).toEqual({ num: 24000, den: 1001 });
    expect(parseFrameRate('25')).toEqual({ num: 25, den: 1 });
    expect(parseFrameRate('12.5')).toEqual({ num: 25, den: 2 });
    expect(FRAME_RATES[0].rate).toEqual(parseFrameRate('23.976'));
  });
  it('validates the range', () => {
    for (const bad of ['0', '0.5', '301', 'abc', '1/0', '-25']) expect(() => parseFrameRate(bad), bad).toThrow(SubtitleError);
  });
  it('23.976 → 25 is exact and reversible', () => {
    const from = parseFrameRate('23.976'), to = parseFrameRate('25');
    const src = [cue(0, 1001, 'a'), cue(3600000, 3602000, 'b'), cue(7207200, 7210000, 'c')];
    const out = convertFrameRate(src, from, to);
    // t * (24000/1001) / 25 = t * 960 / 1001
    expect(out.map(c => c.start)).toEqual([0, Math.round(3600000 * 960 / 1001), 6912000]);
    expect(out[0].end).toBe(960);
    const back = convertFrameRate(out, to, from);
    expect(back[2].start).toBe(7207200);
  });
  it('handles very long timelines without precision loss', () => {
    const big = 99 * 3600000 + 59 * 60000 + 59999;
    const out = convertFrameRate([cue(big, big + 1, 'x')], { num: 30000, den: 1001 }, { num: 24000, den: 1001 });
    const expected = (BigInt(big) * 30000n * 1001n * 2n + 1001n * 24000n) / (2n * 1001n * 24000n);
    expect(out[0].start).toBe(Number(expected));
  });
});
