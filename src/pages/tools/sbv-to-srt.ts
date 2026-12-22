import { converterPage, lineEndingOpt } from './_converters';

export const pages = [converterPage({
  slug: 'sbv-to-srt',
  from: ['sbv'],
  to: 'srt',
  next: ['subtitle-sync', 'srt-to-vtt', 'subtitle-editor'],
  options: (_ctx, ui) => lineEndingOpt(ui)
})];
