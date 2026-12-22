import { afterEach, describe, expect, it, vi } from 'vitest';
import { bucket, sanitize, setAnalyticsProvider, track, isAnalyticsEnabled } from '../../../src/client/lib/analytics';

afterEach(() => setAnalyticsProvider(null));

describe('analytics sanitize()', () => {
  it('drops filenames, subtitle text and unknown keys', () => {
    const out = sanitize({
      tool: 'srt-to-vtt',
      from: 'srt',
      to: 'vtt',
      filename: 'my holiday.srt',
      file: 'movie.srt',
      text: 'Hello there',
      cue: '00:00:01,000 --> 00:00:02,000',
      url: 'https://example.com/x',
      locale: 'en'
    });
    expect(out).toEqual({ tool: 'srt-to-vtt', from: 'srt', to: 'vtt', locale: 'en' });
  });

  it('drops allowed keys whose values look like free text, paths or non-strings', () => {
    const out = sanitize({
      tool: 'My Movie (2024).srt with spaces',
      error: 'C:\\Users\\name\\movie.srt',
      from: 'srt\nInjected',
      to: 'a'.repeat(41),
      cues: 120,
      files: { n: 3 },
      locale: '<b>en</b>'
    });
    expect(out).toEqual({});
  });

  it('bucket() never reveals exact counts', () => {
    expect([0, 1, 10, 11, 100, 101, 1000, 5000].map(bucket)).toEqual(['0', '1-10', '1-10', '11-100', '11-100', '101-1000', '101-1000', '1000+']);
  });
});

describe('analytics track()', () => {
  it('is a no-op and makes no network request without a provider', () => {
    const fetchSpy = vi.fn();
    const beaconSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubGlobal('navigator', { sendBeacon: beaconSpy });
    try {
      expect(isAnalyticsEnabled()).toBe(false);
      expect(() => track('tool_opened', { tool: 'srt-to-vtt', filename: 'secret.srt' })).not.toThrow();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(beaconSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('passes only sanitized attributes to a registered provider and swallows provider errors', () => {
    const send = vi.fn();
    setAnalyticsProvider({ send });
    track('conversion_completed', { tool: 'srt-to-vtt', text: 'Subtitle line', filename: 'a.srt' });
    expect(send).toHaveBeenCalledWith('conversion_completed', { tool: 'srt-to-vtt' });
    setAnalyticsProvider({ send: () => { throw new Error('blocked'); } });
    expect(() => track('tool_opened')).not.toThrow();
  });
});
