import { describe, expect, it } from 'vitest';
import {
  parseSubtitle, serializeSubtitle, detectFormat, convertSubtitle, cuesFromJson, compatibleOutputs, extensionFor, mimeFor,
  type OutputFormat
} from '../../../src/core';
import { fixture, view } from './helpers';

const sample = fixture('sample.srt');

describe('detectFormat', () => {
  it('detects by content first', () => {
    expect(detectFormat(sample)).toEqual({ format: 'srt', confidence: 'high' });
    expect(detectFormat('\uFEFFWEBVTT\n\n00:01.000 --> 00:02.000\nx').format).toBe('vtt');
    expect(detectFormat(fixture('sample.ass'))).toEqual({ format: 'ass', confidence: 'high' });
    expect(detectFormat(fixture('sample.ssa')).format).toBe('ssa');
    expect(detectFormat(fixture('sample.ttml'))).toEqual({ format: 'ttml', confidence: 'high' });
    expect(detectFormat('<?xml version="1.0"?>\n<tt xmlns="http://www.w3.org/2006/10/ttaf1"><body/></tt>').format).toBe('dfxp');
    expect(detectFormat('0:00:01.000,0:00:03.500\nHello').format).toBe('sbv');
    expect(detectFormat('Just some words.').format).toBe('txt');
    expect(detectFormat('   ').format).toBeNull();
  });
  it('uses the extension only as a hint', () => {
    expect(detectFormat(sample, 'movie.vtt').format).toBe('srt');
    expect(detectFormat('00:00:01.000 --> 00:00:02.000\nNo header', 'a.vtt')).toEqual({ format: 'vtt', confidence: 'medium' });
    expect(detectFormat('plain words', 'x.srt').confidence).toBe('low');
  });
});

describe('SRT', () => {
  it('parses multiline cues and preserves Unicode byte-exact', () => {
    const doc = parseSubtitle(sample);
    expect(doc.format).toBe('srt');
    expect(doc.cues).toHaveLength(3);
    expect(doc.cues[0].text).toBe('Xin chào <i>thế giới</i>\nTiếng Việt có dấu');
    expect(doc.cues[1].text).toBe('مرحبا بالعالم');
    expect(doc.cues[2].text).toBe('你好，世界 🎬👍🏽\nこんにちは');
    expect(doc.cues[0].identifier).toBe('1');
    expect(doc.diagnostics).toEqual([]);
  });
  it('normalizes CRLF and CR', () => {
    const crlf = parseSubtitle(fixture('crlf.srt'));
    expect(view(crlf.cues)).toEqual([{ start: 1000, end: 2000, text: 'CRLF line' }, { start: 2500, end: 4000, text: 'Second' }]);
    const cr = parseSubtitle(fixture('crlf.srt').replace(/\r\n/g, '\r'));
    expect(view(cr.cues)).toEqual(view(crlf.cues));
  });
  it('normalizes inline tags and keeps font colors', () => {
    const doc = parseSubtitle('1\n00:00:01,000 --> 00:00:02,000\n<I>a</I> <B>b</B> <font color="#ff0000" face="Arial">c</font> <span>d</span>');
    expect(doc.cues[0].text).toBe('<i>a</i> <b>b</b> <font color="#ff0000">c</font> d');
    expect(doc.meta.dropped).toEqual({ styling: 1 });
  });
  it('handles missing numbers, missing blank lines and reports them', () => {
    const doc = parseSubtitle('00:00:01,000 --> 00:00:02,000\nA\n2\n00:00:03,000 --> 00:00:04,000\nB');
    expect(view(doc.cues)).toEqual([{ start: 1000, end: 2000, text: 'A' }, { start: 3000, end: 4000, text: 'B' }]);
    expect(doc.diagnostics.map(d => d.code)).toContain('missing-blank-line');
  });
  it('turns ASS override tags inside SRT into tags or loss', () => {
    const doc = parseSubtitle('1\n00:00:01,000 --> 00:00:02,000\n{\\an8}{\\i1}Top{\\i0}');
    expect(doc.cues[0].text).toBe('<i>Top</i>');
    expect(doc.meta.dropped?.positioning).toBe(1);
  });
  it('lenient mode reports malformed blocks with line numbers', () => {
    const doc = parseSubtitle('1\n00:00:01,000 --> 00:00:02,000\nok\n\ngarbage block\nmore\n\n3\n00:00:99,000 --> 00:00:03,000\nbad\n\n4\n0:0:1,500 --> 00:00:02,000\nloose');
    expect(doc.cues.map(c => c.text)).toEqual(['ok', 'loose']);
    const codes = doc.diagnostics.map(d => [d.code, d.line]);
    expect(codes).toContainEqual(['malformed-block', 5]);
    expect(codes).toContainEqual(['invalid-timing', 9]);
    expect(codes).toContainEqual(['timestamp-repaired', 13]);
  });
  it('keeps non-positive durations as diagnostics in lenient mode and throws in strict mode', () => {
    const text = '1\n00:00:04,000 --> 00:00:03,000\nX';
    const doc = parseSubtitle(text);
    expect(doc.cues).toHaveLength(1);
    expect(doc.diagnostics[0]).toMatchObject({ code: 'non-positive-duration', cueIndex: 0, line: 2, severity: 'warning' });
    expect(() => parseSubtitle(text, { lenient: false })).toThrow(/ends before/);
  });
  it('reports ordering and overlaps', () => {
    const doc = parseSubtitle('1\n00:00:05,000 --> 00:00:06,000\nA\n\n2\n00:00:01,000 --> 00:00:02,000\nB\n\n3\n00:00:01,500 --> 00:00:03,000\nC');
    expect(doc.diagnostics.map(d => d.code)).toEqual(['unordered', 'overlap']);
  });
});

describe('WebVTT', () => {
  const vtt = `WEBVTT - Kind: captions

STYLE
::cue { color: yellow }

REGION
id:top width:40%

NOTE This is a note
spanning lines

intro
00:00:01.000 --> 00:00:03.000 align:start line:10%
<v.loud Anna>Hello <c.yellow>there</c> &amp; <i>you</i>

00:04.000 --> 00:06.000
<lang en>Ruby</lang> <ruby>漢<rt>kan</rt></ruby> <00:00:04.500>karaoke
`;
  it('parses settings, ids, voices and preserves blocks', () => {
    const doc = parseSubtitle(vtt);
    expect(doc.cues[0]).toMatchObject({ identifier: 'intro', settings: 'align:start line:10%', speaker: 'Anna', text: 'Hello there & <i>you</i>' });
    expect(doc.cues[1].text).toBe('Ruby 漢(kan) karaoke');
    expect(doc.meta.vtt).toEqual({
      header: '- Kind: captions', styles: ['STYLE\n::cue { color: yellow }'], regions: ['REGION\nid:top width:40%'],
      notes: ['NOTE This is a note\nspanning lines']
    });
    expect(doc.meta.dropped).toEqual({ 'vtt-markup': 2, karaoke: 1 });
  });
  it('re-emits meta blocks, settings and voices for VTT→VTT', () => {
    const doc = parseSubtitle(vtt);
    const out = serializeSubtitle(doc, 'vtt');
    expect(out).toContain('WEBVTT - Kind: captions\n\nSTYLE\n::cue { color: yellow }\n\nREGION\nid:top width:40%\n\nNOTE This is a note\nspanning lines');
    expect(out).toContain('intro\n00:00:01.000 --> 00:00:03.000 align:start line:10%\n<v Anna>Hello there &amp; <i>you</i>');
    const again = parseSubtitle(out);
    expect(view(again.cues)).toEqual(view(doc.cues));
    expect(again.meta.vtt).toEqual(doc.meta.vtt);
  });
  it('drops the voice tag for SRT while keeping cue.speaker', () => {
    const r = convertSubtitle(vtt, 'srt');
    expect(r.output).not.toContain('<v');
    expect(r.output).toContain('Hello there & <i>you</i>');
    expect(r.loss.items.find(i => i.code === 'voices')?.count).toBe(1);
  });
  it('escapes text that would break WebVTT', () => {
    const out = serializeSubtitle([{ id: 'a', start: 0, end: 1000, text: 'a < b & c --> d\n\nnext' }], 'vtt');
    expect(out).toBe('WEBVTT\n\n00:00:00.000 --> 00:00:01.000\na &lt; b &amp; c --&gt; d\nnext\n');
  });
  it('tolerates a missing header in lenient mode only', () => {
    const doc = parseSubtitle('00:00:01.000 --> 00:00:02.000\nNo header', { format: 'vtt' });
    expect(doc.diagnostics[0].code).toBe('missing-header');
    expect(() => parseSubtitle('00:00:01.000 --> 00:00:02.000\nNo header', { format: 'vtt', lenient: false })).toThrow();
  });
});

describe('ASS / SSA', () => {
  const ass = fixture('sample.ass');
  it('parses events with commas in text, line breaks and override tags', () => {
    const doc = parseSubtitle(ass);
    expect(doc.format).toBe('ass');
    expect(doc.cues.map(c => c.text)).toEqual([
      '<i>Hello</i>, world, with commas\nline two', 'Sign kara', 'Top\u00A0line <b>bold</b>', 'Drawing removed'
    ]);
    expect(doc.cues[0]).toMatchObject({ speaker: 'Bob', style: 'Default', start: 1000, end: 3500 });
    expect(doc.cues[2].ass?.layer).toBe(1);
    expect(doc.meta.ass?.styles.map(s => s.name)).toEqual(['Default', 'Sign']);
    expect(doc.meta.ass?.styles[1]).toMatchObject({ fontName: 'Verdana', bold: true, alignment: 8, primaryColour: '&H0000FFFF' });
    expect(doc.meta.ass?.comments).toHaveLength(1);
    expect(doc.meta.ass?.extraSections).toContain('[Fonts]');
    expect(doc.meta.title).toBe('Sample');
  });
  it('ASS→ASS keeps raw text, styles, comments and extra sections', () => {
    const doc = parseSubtitle(ass);
    const out = serializeSubtitle(doc, 'ass');
    expect(out).toContain('Dialogue: 0,0:00:04.00,0:00:05.00,Sign,,0,0,0,,{\\pos(10,20)\\c&H00FF00&}Sign {\\k20}ka{\\k30}ra');
    expect(out).toContain('Style: Sign,Verdana,36,&H0000FFFF');
    expect(out).toContain('Comment: 0,0:00:09.00');
    expect(out).toContain('[Fonts]\nfontname: test.ttf');
    const again = parseSubtitle(out);
    expect(view(again.cues)).toEqual(view(doc.cues));
    expect(again.cues.map(c => c.ass?.rawText)).toEqual(doc.cues.map(c => c.ass?.rawText));
  });
  it('uses edited text instead of stale rawText', () => {
    const doc = parseSubtitle(ass);
    doc.cues[1].text = 'Edited {brace}';
    const out = serializeSubtitle(doc, 'ass');
    expect(out).toContain(',Sign,,0,0,0,,Edited \\{brace\\}');
  });
  it('parses SSA v4 styles and converts alignment', () => {
    const doc = parseSubtitle(fixture('sample.ssa'));
    expect(doc.format).toBe('ssa');
    expect(doc.cues.map(c => c.text)).toEqual(['SSA line one', 'Second\nline']);
    expect(doc.meta.ass?.styles[0]).toMatchObject({ fontName: 'Tahoma', alignment: 8, primaryColour: '&H00FFFFFF', bold: true });
    const out = serializeSubtitle(doc, 'ass');
    expect(out).toContain('ScriptType: v4.00+');
    expect(out).toMatch(/Style: Default,Tahoma,24,&H00FFFFFF,.*,8,30,30,10,1/);
  });
  it('SRT→ASS writes a valid script with the requested default style', () => {
    const doc = parseSubtitle(sample);
    const out = serializeSubtitle(doc, 'ass', {
      assStyle: { fontName: 'Noto, Sans', fontSize: 60, primaryColour: '#FF8800', bold: true, alignment: 8, outline: 2, shadow: 0, marginV: 30 },
      assResolution: { x: 1280, y: 720 }
    });
    const lines = out.split('\n');
    expect(lines[0]).toBe('[Script Info]');
    expect(out).toContain('ScriptType: v4.00+\nPlayResX: 1280\nPlayResY: 720');
    expect(out).toContain('ScaledBorderAndShadow: yes');
    expect(out).toContain('Style: Default,Noto  Sans,60,&H000088FF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,8,27,27,30,1');
    const dialogue = lines.filter(l => l.startsWith('Dialogue:'));
    expect(dialogue).toHaveLength(3);
    expect(dialogue[0]).toBe('Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,Xin chào {\\i1}thế giới{\\i0}\\NTiếng Việt có dấu');
    for (const d of dialogue) expect(d.split(',').length).toBeGreaterThanOrEqual(10);
    expect(view(parseSubtitle(out).cues)).toEqual(view(doc.cues));
  });
  it('falls back to Default for unknown styles and ignores invalid overrides', () => {
    const out = serializeSubtitle([{ id: 'x', start: 0, end: 1000, text: 'Hi', style: 'Missing' }], 'ass', {
      assStyle: { fontSize: -4, alignment: 12, primaryColour: 'nonsense' }
    });
    expect(out).toContain(',Default,,0,0,0,,Hi');
    expect(out).toMatch(/Style: Default,Arial,54,&H00FFFFFF/);
    expect(out).toMatch(/,2,40,40,40,1\n/);
  });
});

describe('SBV, TTML, TXT', () => {
  it('parses and writes SBV', () => {
    const doc = parseSubtitle('0:00:01.000,0:00:03.500\nHello\nworld\n\n0:00:04.000,0:00:05.000\nNext');
    expect(doc.format).toBe('sbv');
    expect(view(doc.cues)).toEqual([{ start: 1000, end: 3500, text: 'Hello\nworld' }, { start: 4000, end: 5000, text: 'Next' }]);
    expect(serializeSubtitle(doc, 'sbv')).toBe('0:00:01.000,0:00:03.500\nHello\nworld\n\n0:00:04.000,0:00:05.000\nNext\n');
  });
  it('parses TTML clock, frame, offset and tick times, styles and entities', () => {
    const doc = parseSubtitle(fixture('sample.ttml'));
    expect(doc.format).toBe('ttml');
    expect(view(doc.cues)).toEqual([
      { start: 1000, end: 2500, text: 'Xin chào\nthế giới & bạn' },
      { start: 3000, end: 4480, text: '<i>Frame based</i>' },
      { start: 5000, end: 6500, text: 'Offset <b>bold</b> text' },
      { start: 7000, end: 8000, text: 'Ticks 😀 👍' }
    ]);
    expect(doc.cues[0].region).toBe('bottom');
    expect(doc.meta.ttml).toEqual({ lang: 'vi', frameRate: 25, tickRate: 10000000 });
    expect(doc.meta.dropped?.colors).toBe(1);
  });
  it('never resolves DOCTYPE entities', () => {
    const evil = '<?xml version="1.0"?>\n<!DOCTYPE tt [<!ENTITY xxe SYSTEM "file:///etc/passwd"><!ENTITY big "AAAA">]>\n<tt xmlns="http://www.w3.org/ns/ttml"><body><div><p begin="1s" end="2s">&xxe;&big;ok</p></div></body></tt>';
    const doc = parseSubtitle(evil);
    expect(doc.cues[0].text).toBe('&xxe;&big;ok');
    expect(doc.diagnostics.map(d => d.code)).toEqual(expect.arrayContaining(['doctype-ignored', 'unknown-entity']));
  });
  it('writes valid escaped TTML', () => {
    const out = serializeSubtitle([{ id: 'a', start: 0, end: 1500, text: '<i>a & b</i> <c>\nline2' }], 'ttml', { ttmlLang: 'vi' });
    expect(out).toContain('xml:lang="vi"');
    expect(out).toContain('<p begin="00:00:00.000" end="00:00:01.500"><span tts:fontStyle="italic">a &amp; b</span> &lt;c&gt;<br/>line2</p>');
    const back = parseSubtitle(out);
    expect(view(back.cues)).toEqual([{ start: 0, end: 1500, text: '<i>a & b</i> <c>\nline2' }]);
  });
  it('TXT input: paragraphs get sequential timing', () => {
    const doc = parseSubtitle('First paragraph\nstill first\n\nSecond one', { txtCueDuration: 3000 });
    expect(doc.format).toBe('txt');
    expect(view(doc.cues)).toEqual([{ start: 0, end: 3000, text: 'First paragraph\nstill first' }, { start: 3000, end: 6000, text: 'Second one' }]);
  });
  it('TXT input: uses timestamps when present', () => {
    const doc = parseSubtitle('[00:00:01] Hello there\n[00:00:04] General Kenobi\ncontinued\n00:00:07.500 Last');
    expect(view(doc.cues)).toEqual([
      { start: 1000, end: 4000, text: 'Hello there' },
      { start: 4000, end: 7500, text: 'General Kenobi\ncontinued' },
      { start: 7500, end: 9500, text: 'Last' }
    ]);
  });
});

describe('round trips', () => {
  const targets: OutputFormat[] = ['srt', 'vtt', 'ass', 'sbv', 'ttml'];
  const base = parseSubtitle(sample);
  for (const target of targets) {
    it(`SRT → ${target} → parse preserves timing and text`, () => {
      const out = serializeSubtitle(base, target);
      const back = parseSubtitle(out);
      const expected = target === 'sbv' ? view(base.cues).map(c => ({ ...c, text: c.text.replace(/<\/?i>/g, '') })) : view(base.cues);
      expect(view(back.cues)).toEqual(expected);
    });
  }
  it('JSON round trip', () => {
    const json = serializeSubtitle(base, 'json');
    const data = JSON.parse(json);
    expect(data.format).toBe('srt');
    expect(data.cues[0]).toEqual({ index: 1, start: 1000, end: 3000, startTime: '00:00:01.000', endTime: '00:00:03.000', text: base.cues[0].text, identifier: '1' });
    expect(view(cuesFromJson(json))).toEqual(view(base.cues));
  });
  it('VTT → ASS → VTT keeps cues', () => {
    const v = parseSubtitle(serializeSubtitle(base, 'vtt'));
    const a = parseSubtitle(serializeSubtitle(v, 'ass'));
    expect(view(parseSubtitle(serializeSubtitle(a, 'vtt')).cues)).toEqual(view(base.cues));
  });
  it('CRLF output option', () => {
    expect(serializeSubtitle(base, 'srt', { lineEnding: '\r\n' })).toMatch(/^1\r\n00:00:01,000 --> 00:00:03,000\r\n/);
  });
  it('capability helpers', () => {
    expect(compatibleOutputs('srt')).toContain('vtt');
    expect(compatibleOutputs('ttml')).toHaveLength(8);
    expect(extensionFor('vtt')).toBe('vtt');
    expect(mimeFor('vtt')).toBe('text/vtt');
    expect(mimeFor('ttml')).toBe('application/ttml+xml');
  });
});
