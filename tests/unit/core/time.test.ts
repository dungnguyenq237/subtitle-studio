import { describe, expect, it } from 'vitest';
import { parseTimestamp, formatTimestamp, formatDuration, parseTimestampLoose, SubtitleError } from '../../../src/core';

describe('timestamps', () => {
  it('parses SRT, VTT, short VTT, ASS and SBV forms', () => {
    expect(parseTimestamp('01:02:03,456')).toBe(3723456);
    expect(parseTimestamp('01:02:03.456')).toBe(3723456);
    expect(parseTimestamp('02:03.456')).toBe(123456);
    expect(parseTimestamp('0:01:02.45')).toBe(62450);
    expect(parseTimestamp('0:00:01.000')).toBe(1000);
    expect(parseTimestamp('100:00:00.000')).toBe(360000000);
    expect(parseTimestamp(' 00:00:01,5 ')).toBe(1500);
  });

  it('throws SubtitleError(invalid-timestamp) with params on strict failures', () => {
    for (const bad of ['00:00:99,000', '0:0:1,5', 'abc', '', '00:61:00,000', '1:2', '00:00:01,0000']) {
      let err: unknown;
      try { parseTimestamp(bad); } catch (e) { err = e; }
      expect(err, bad).toBeInstanceOf(SubtitleError);
      expect((err as SubtitleError).code).toBe('invalid-timestamp');
      expect((err as SubtitleError).params?.value).toBe(bad.trim());
    }
  });

  it('rejects values beyond safe integers', () => {
    expect(() => parseTimestamp('999999999999999999:00:00.000')).toThrow(SubtitleError);
  });

  it('loose parsing recovers malformed punctuation but never out-of-range values', () => {
    expect(parseTimestampLoose('0:0:1,5')).toBe(1500);
    expect(parseTimestampLoose('00.00.02.250')).toBe(2250);
    expect(parseTimestampLoose('00:00:03:100')).toBe(3100);
    expect(parseTimestampLoose('00:00:75,000')).toBeNull();
  });

  it('formats every style', () => {
    expect(formatTimestamp(3723456, 'srt')).toBe('01:02:03,456');
    expect(formatTimestamp(3723456, 'vtt')).toBe('01:02:03.456');
    expect(formatTimestamp(3723456, 'ttml')).toBe('01:02:03.456');
    expect(formatTimestamp(3723456, 'sbv')).toBe('1:02:03.456');
    expect(formatTimestamp(3723456, 'ass')).toBe('1:02:03.46');
    expect(formatTimestamp(59995, 'ass')).toBe('0:01:00.00');
    expect(formatTimestamp(-5, 'srt')).toBe('00:00:00,000');
    expect(formatTimestamp(360000000, 'srt')).toBe('100:00:00,000');
  });

  it('round-trips through format and parse', () => {
    for (const ms of [0, 1, 999, 1000, 59999, 3599999, 3600000, 86399999]) {
      expect(parseTimestamp(formatTimestamp(ms, 'srt'))).toBe(ms);
      expect(parseTimestamp(formatTimestamp(ms, 'vtt'))).toBe(ms);
      expect(parseTimestamp(formatTimestamp(ms, 'sbv'))).toBe(ms);
    }
  });

  it('formats human durations', () => {
    expect(formatDuration(4200)).toBe('4.2 s');
    expect(formatDuration(3000)).toBe('3 s');
    expect(formatDuration(62500)).toBe('1:02.5');
    expect(formatDuration(3723400)).toBe('1:02:03.4');
  });
});
