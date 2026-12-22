import { converterPage, lineEndingOpt } from './_converters';

export const pages = [converterPage({
  slug: 'srt-to-sbv',
  from: ['srt'],
  to: 'sbv',
  next: ['subtitle-quality-checker', 'subtitle-sync'],
  options: (_ctx, ui) => lineEndingOpt(ui)
})];
