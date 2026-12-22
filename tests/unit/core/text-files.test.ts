import { describe, expect, it } from 'vitest';
import {
  csvCell, safeFilename, uniqueFilenames, replaceExtension, removeTimestamps, cuesToPlainText, stripMarkup, serializeSubtitle,
  createCueId
} from '../../../src/core';
import { cue, fixture } from './helpers';

describe('CSV', () => {
  it('neutralizes formula injection and quotes per RFC 4180', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@cmd')).toBe("'@cmd");
    expect(csvCell('\tx')).toBe("'\tx");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('=1,2')).toBe('"\'=1,2"');
  });
  it('CSV output has the documented columns', () => {
    const out = serializeSubtitle([cue(0, 1500, '=HYPERLINK("x")'), cue(2000, 3000, '<i>a</i>, b', { speaker: 'Ann' })], 'csv');
    expect(out).toBe('index,start,end,duration_ms,text,speaker\n1,00:00:00.000,00:00:01.500,1500,"\'=HYPERLINK(""x"")",\n2,00:00:02.000,00:00:03.000,1000,"a, b",Ann\n');
  });
});

describe('filenames', () => {
  it('safeFilename strips paths, controls and reserved names', () => {
    expect(safeFilename('../../etc/passwd')).toBe('passwd');
    expect(safeFilename('C:\\Users\\me\\movie.srt', 'vtt')).toBe('movie.vtt');
    expect(safeFilename('movie', 'srt')).toBe('movie.srt');
    expect(safeFilename('a<b>c:d|e?f*g"h\u0000i')).toBe('a_b_c_d_e_f_g_h_i');
    expect(safeFilename('CON')).toBe('_CON');
    expect(safeFilename('lpt1.srt')).toBe('_lpt1.srt');
    expect(safeFilename('name. . ')).toBe('name');
    expect(safeFilename('Phim tiếng Việt 字幕', 'srt')).toBe('Phim tiếng Việt 字幕.srt');
    expect(safeFilename('')).toBe('subtitles');
    expect(Array.from(safeFilename('x'.repeat(300), 'srt')).length).toBe(120);
    expect(safeFilename('🎬'.repeat(200)).length).toBeLessThanOrEqual(240);
  });
  it('uniqueFilenames is case-insensitive', () => {
    expect(uniqueFilenames(['a.srt', 'A.srt', 'a.srt', 'a (2).srt', 'b'])).toEqual(['a.srt', 'A (2).srt', 'a (3).srt', 'a (2) (2).srt', 'b']);
  });
  it('replaceExtension', () => {
    expect(replaceExtension('movie.en.srt', 'vtt')).toBe('movie.en.vtt');
    expect(replaceExtension('movie', '.ass')).toBe('movie.ass');
    expect(replaceExtension('dir.v2/movie', 'srt')).toBe('dir.v2/movie.srt');
  });
  it('createCueId is unique', () => {
    const ids = new Set(Array.from({ length: 10000 }, () => createCueId()));
    expect(ids.size).toBe(10000);
  });
});

describe('removeTimestamps', () => {
  it('cleans SRT and VTT files', () => {
    expect(removeTimestamps(fixture('sample.srt'))).toBe('Xin chào <i>thế giới</i>\nTiếng Việt có dấu\nمرحبا بالعالم\n你好，世界 🎬👍🏽\nこんにちは\n');
    expect(removeTimestamps(fixture('sample.srt'), { stripFormatting: true, keepBlankLines: true }).split('\n\n')).toHaveLength(3);
    expect(removeTimestamps('WEBVTT\n\nNOTE x\n\n1\n00:01.000 --> 00:02.000\n<v Ann>Hi &amp; bye\n')).toBe('Ann: Hi & bye\n');
  });
  it('cleans ASS, SBV and TTML', () => {
    expect(removeTimestamps(fixture('sample.ass'))).toContain('<i>Hello</i>, world, with commas\nline two');
    expect(removeTimestamps('0:00:01.000,0:00:02.000\nHello\n\n0:00:03.000,0:00:04.000\nWorld')).toBe('Hello\nWorld\n');
    expect(removeTimestamps(fixture('sample.ttml'))).toContain('Frame based');
  });
  it('cleans transcripts but keeps numbers in dialogue', () => {
    const transcript = '[00:01:02] Hello there\n(01:05) I have 3 cats\n00:01:10.500 Speaker: Call me at 10:30 tonight\n0:03 text\n1:20 more text';
    expect(removeTimestamps(transcript)).toBe('Hello there\nI have 3 cats\nSpeaker: Call me at 10:30 tonight\ntext\nmore text\n');
    expect(removeTimestamps('Call me at 10:30 tonight.\nI have 3 cats.')).toBe('Call me at 10:30 tonight.\nI have 3 cats.\n');
    expect(removeTimestamps('10:30 is when we meet.')).toBe('10:30 is when we meet.\n');
    expect(removeTimestamps('Intro [00:00:05] middle')).toBe('Intro middle\n');
  });
});

describe('cuesToPlainText', () => {
  const cues = [
    cue(0, 1000, '<i>Hello</i> there,', { speaker: 'Ann' }),
    cue(1000, 2000, 'how are you?', { speaker: 'Ann' }),
    cue(5000, 6000, 'Fine.', { speaker: 'Bob' }),
    cue(6100, 7000, 'Really fine.', { speaker: 'Bob' })
  ];
  it('one cue per line with speakers by default', () => {
    expect(cuesToPlainText(cues)).toBe('Ann: Hello there,\nAnn: how are you?\nBob: Fine.\nBob: Really fine.\n');
    expect(cuesToPlainText(cues, { keepSpeakers: false, blankLineBetween: true })).toBe('Hello there,\n\nhow are you?\n\nFine.\n\nReally fine.\n');
    expect(cuesToPlainText(cues, { stripFormatting: false, keepSpeakers: false }).startsWith('<i>Hello</i>')).toBe(true);
  });
  it('merges paragraphs on sentence end + gap or speaker change', () => {
    expect(cuesToPlainText(cues, { mergeParagraphs: true })).toBe('Ann: Hello there, how are you?\n\nBob: Fine. Really fine.\n');
    const long = [cue(0, 1000, 'One.'), cue(1100, 2000, 'Two.'), cue(5000, 6000, 'Three.')];
    expect(cuesToPlainText(long, { mergeParagraphs: true })).toBe('One. Two.\n\nThree.\n');
  });
  it('dedupes rolling captions', () => {
    const rolling = [cue(0, 1000, 'we are going'), cue(1000, 2000, 'we are going\nto the market'), cue(2000, 3000, 'to the market\ntoday'), cue(3000, 4000, 'today')];
    expect(cuesToPlainText(rolling, { dedupeRolling: true })).toBe('we are going\nto the market\ntoday\n');
  });
  it('stripMarkup removes tags and override blocks', () => {
    expect(stripMarkup('<i>a</i>{\\an8}<font color="red">b</font><00:00:01.000>c')).toBe('abc');
    expect(stripMarkup('a < b > c')).toBe('a < b > c');
  });
});
