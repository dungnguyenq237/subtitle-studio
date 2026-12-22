import { describe, expect, it } from 'vitest';
import { decodeBytes, candidateDecodings, fixMojibake, encodeUtf8, parseSubtitle } from '../../../src/core';

const VI = 'Tiếng Việt: Xin chào các bạn, đây là phụ đề.';

function utf16(text: string, le: boolean, bom: boolean): Uint8Array {
  const out: number[] = bom ? (le ? [0xff, 0xfe] : [0xfe, 0xff]) : [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (le) out.push(c & 0xff, c >> 8); else out.push(c >> 8, c & 0xff);
  }
  return new Uint8Array(out);
}

/** windows-1252 bytes for Latin-1 range text. */
const latin1 = (text: string) => new Uint8Array(Array.from(text, ch => ch.charCodeAt(0)));

describe('decodeBytes', () => {
  it('decodes UTF-8 with and without BOM', () => {
    expect(decodeBytes(encodeUtf8(VI))).toMatchObject({ text: VI, encoding: 'utf-8', hadBom: false, confidence: 'high', replacements: 0 });
    expect(decodeBytes(encodeUtf8(VI, true))).toMatchObject({ text: VI, encoding: 'utf-8', hadBom: true });
  });
  it('decodes UTF-16 LE/BE by BOM and by null-byte heuristics', () => {
    const srt = '1\n00:00:01,000 --> 00:00:02,000\n' + VI + '\n';
    expect(decodeBytes(utf16(srt, true, true))).toMatchObject({ text: srt, encoding: 'utf-16le', hadBom: true });
    expect(decodeBytes(utf16(srt, false, true))).toMatchObject({ text: srt, encoding: 'utf-16be', hadBom: true });
    expect(decodeBytes(utf16(srt, true, false))).toMatchObject({ text: srt, encoding: 'utf-16le', hadBom: false, confidence: 'medium' });
    expect(decodeBytes(utf16(srt, false, false))).toMatchObject({ text: srt, encoding: 'utf-16be' });
  });
  it('falls back to windows-1252 for Western legacy files', () => {
    const text = 'Ça va très bien, merci. Où est la gare? « déjà vu » - naïve café';
    const r = decodeBytes(latin1(text));
    expect(r.text).toBe(text);
    expect(r.encoding).toBe('windows-1252');
  });
  it('detects windows-1258 Vietnamese', () => {
    // "Việt Nam đẹp" in windows-1258: Vi ê(EA) + combining dot below (F2) + t, đ = F0, e + dot below + p
    const bytes = new Uint8Array([0x56, 0x69, 0xea, 0xf2, 0x74, 0x20, 0x4e, 0x61, 0x6d, 0x20, 0xf0, 0x65, 0xf2, 0x70, 0x2c, 0x20, 0x74, 0x69, 0xea, 0xec, 0x6e, 0x67, 0x20, 0x56, 0x69, 0xea, 0xf2, 0x74]);
    const r = decodeBytes(bytes);
    expect(r.encoding).toBe('windows-1258');
    expect(r.text).toBe('Việt Nam đẹp, tiếng Việt');
  });
  it('decodes Shift_JIS Japanese', () => {
    const bytes = new Uint8Array([0x82, 0xb1, 0x82, 0xf1, 0x82, 0xc9, 0x82, 0xbf, 0x82, 0xcd, 0x81, 0x41, 0x90, 0xa2, 0x8a, 0x45, 0x81, 0x49]);
    const r = decodeBytes(bytes);
    expect(r.encoding).toBe('shift_jis');
    expect(r.text).toBe('こんにちは、世界！');
  });
  it('explicit selection and replacement counting', () => {
    const bad = new Uint8Array([0x48, 0x69, 0xff, 0xfe, 0x21]);
    const r = decodeBytes(bad, 'utf-8');
    expect(r.encoding).toBe('utf-8');
    expect(r.replacements).toBe(2);
    expect(decodeBytes(latin1('café'), 'windows-1252').text).toBe('café');
    expect(decodeBytes(latin1('café'), 'iso-8859-1').text).toBe('café');
  });
  it('ranks candidates (UTF-8 bytes read as cp1252 rank lower)', () => {
    const c = candidateDecodings(encodeUtf8(VI));
    expect(c[0].encoding).toBe('utf-8');
    expect(c[0].text).toBe(VI);
    expect(c[0].score).toBeGreaterThan(c[1].score);
    const cp = c.find(x => x.encoding === 'windows-1252')!;
    expect(cp.text).toContain('áº');
  });
  it('decoded text parses as subtitles', () => {
    const doc = parseSubtitle(decodeBytes(utf16('1\r\n00:00:01,000 --> 00:00:02,000\r\nĐây\r\n', true, true)).text);
    expect(doc.cues[0].text).toBe('Đây');
  });
});

describe('fixMojibake', () => {
  it('repairs Vietnamese UTF-8 read as cp1252', () => {
    const r = fixMojibake('Tiáº¿ng Viá»‡t');
    expect(r).toEqual({ text: 'Tiếng Việt', changed: true, fixes: 2 });
  });
  it('repairs a full mis-decoded sentence', () => {
    const broken = new TextDecoder('windows-1252').decode(encodeUtf8(VI));
    expect(fixMojibake(broken).text).toBe(VI);
  });
  it('repairs latin-1 (C1 control) variants and French/quotes', () => {
    const latin = new TextDecoder('iso-8859-1').decode(encodeUtf8('Việt — “quoted” café'));
    expect(fixMojibake(latin).text).toBe('Việt — “quoted” café');
    expect(fixMojibake('cafÃ© dÃ©jÃ\u00A0 vu').text).toBe('café déjà vu');
  });
  it('repairs double encoding', () => {
    const once = new TextDecoder('windows-1252').decode(encodeUtf8('é'));
    const twice = new TextDecoder('windows-1252').decode(encodeUtf8(once));
    expect(fixMojibake(twice).text).toBe('é');
  });
  it('never claims fixes on clean text', () => {
    for (const clean of [VI, 'café naïve', 'مرحبا', '你好 🎬', 'plain ascii']) {
      expect(fixMojibake(clean)).toEqual({ text: clean, changed: false, fixes: 0 });
    }
  });
});

describe('candidate ranking for double-encoded UTF-8', () => {
  it('ranks valid UTF-8 first instead of a legacy code page that yields different garbage', async () => {
    const { candidateDecodings, fixMojibake } = await import('../../../src/core');
    const garbled = new TextDecoder('windows-1252').decode(new TextEncoder().encode('Chào buổi sáng, mẹ ơi!\nTiếng Việt'));
    const top = candidateDecodings(new TextEncoder().encode(garbled))[0];
    expect(top.encoding).toBe('utf-8');
    expect(fixMojibake(top.text).text).toContain('Tiếng Việt');
  });
});
