import { html } from '../../build/html';
import { converterPage, optCheck } from './_converters';

export const pages = [converterPage({
  slug: 'srt-to-vtt',
  from: ['srt'],
  to: 'vtt',
  next: ['subtitle-sync', 'subtitle-editor', 'subtitle-quality-checker'],
  options: (_ctx, ui) => html`${optCheck({ opt: 'keepIds', label: ui('keepIds'), hint: ui('keepIdsHint') })}`
})];
