/**
 * Original sample files for the repair & analysis tools (written for Subtitle Studio, no third-party text).
 * Samples contain no markup; they are loaded through the shared dropzone like any other input.
 */

/** Broken SRT with mixed problems: punctuation, numbering, duplicates, empty cue, order, overlap, bad duration. */
export const REPAIR_SAMPLE = {
  name: 'harbour-walk-broken.srt',
  text: [
    '1',
    '00:00:01,000 --> 00:00:03,200',
    'Morning, Lena.   Is the ferry on time?  ',
    '',
    '2',
    '00:00:03,400 --> 00:00:05.900',
    'It left early again.',
    '',
    '00:00:06,100 --> 00:00:08,000',
    'Then we walk along the bridge.',
    '',
    '4',
    '00:00:06,100 --> 00:00:08,000',
    'Then we walk along the bridge.',
    '',
    '5',
    '00:00:08,500 --> 00:00:08,620',
    'Wait!',
    '',
    '5',
    '00:00:12,000 --> 00:00:10,500',
    'Bring the map. It is in my bag.',
    '',
    '7',
    '00:00:13,000 --> 00:00:14,500',
    '',
    '',
    '8',
    '00:00:19,000 --> 00:00:21,500',
    '[Gulls calling]',
    '',
    '9',
    '00:00:15,000 --> 00:00:18,000',
    'We will be there before noon,',
    'if the wind stays calm.',
    '',
    '10',
    '00:00:21,000 --> 00:00:24,000',
    'Look, the old lighthouse.',
    '',
    '11',
    '00:00:25,000 --> 00:00:40,000',
    'It has been dark for years.',
    ''
  ].join('\n')
};

/** Fast, dense SRT that breaks common reading-speed and layout guidelines. */
export const QUALITY_SAMPLE = {
  name: 'market-tour-fast.srt',
  text: [
    '1',
    '00:00:00,500 --> 00:00:02,000',
    'Welcome back to the Saturday market tour, everyone!',
    '',
    '2',
    '00:00:02,020 --> 00:00:03,100',
    'Over here we have the cheese stall, and the queue is already enormous.',
    '',
    '3',
    '00:00:03,200 --> 00:00:05,600',
    'The owner tells me she drives',
    'in from the hills every week',
    'before sunrise.',
    '',
    '4',
    '00:00:05,500 --> 00:00:06,000',
    'Really?',
    '',
    '5',
    '00:00:06,400 --> 00:00:09,400',
    'Try the smoked one first.',
    '',
    '6',
    '00:00:09,500 --> 00:00:18,500',
    'Mm.',
    '',
    '7',
    '00:00:18,600 --> 00:00:20,600',
    '- How much is a wedge?',
    '- Four for the small, seven for the large.',
    '',
    '8',
    '00:00:21,000 --> 00:00:21,400',
    'Deal.',
    '',
    '9',
    '00:00:22,000 --> 00:00:25,000',
    'Next week we visit the flower sellers by the river.',
    ''
  ].join('\n')
};

/** Vietnamese dialogue (correct text). The encoding sample is derived from it at runtime. */
const VIETNAMESE_SOURCE = [
  '1',
  '00:00:01,000 --> 00:00:03,500',
  'Chào buổi sáng, mẹ ơi!',
  '',
  '2',
  '00:00:03,800 --> 00:00:06,400',
  'Hôm nay trời đẹp quá.',
  '',
  '3',
  '00:00:06,800 --> 00:00:09,600',
  'Con muốn ra chợ mua bánh mì nóng.',
  '',
  '4',
  '00:00:10,000 --> 00:00:12,800',
  'Nhớ mang theo áo mưa nhé.',
  ''
].join('\n');

/**
 * Realistic mojibake: the UTF-8 bytes of Vietnamese text decoded as windows-1252, as happens when an old editor
 * opens a UTF-8 file with the wrong code page and saves it again ("Chào" → "ChÃ o").
 */
export function encodingSample(): { name: string; text: string } {
  const utf8 = new TextEncoder().encode(VIETNAMESE_SOURCE);
  let text: string;
  try { text = new TextDecoder('windows-1252').decode(utf8); } catch { text = VIETNAMESE_SOURCE; }
  return { name: 'cho-sang-mojibake.srt', text };
}

/** Three small files in different formats for the batch converter. */
export function batchSamples(): { name: string; text: string }[] {
  return [
    {
      name: 'episode-01.srt',
      text: ['1', '00:00:01,000 --> 00:00:03,000', 'Previously, on the night shift…', '', '2', '00:00:03,500 --> 00:00:06,000', 'Somebody left the bakery lights on.', ''].join('\n')
    },
    {
      name: 'episode-02.vtt',
      text: ['WEBVTT', '', '00:00:00.800 --> 00:00:02.900', 'The ovens are warm by four a.m.', '', '00:00:03.200 --> 00:00:05.600', '<i>Flour everywhere, as usual.</i>', ''].join('\n')
    },
    {
      name: 'episode-03.sbv',
      text: ['0:00:01.200,0:00:03.400', 'Who ordered three hundred rolls?', '', '0:00:03.900,0:00:06.100', 'Check the note on the door.', ''].join('\n')
    }
  ];
}
