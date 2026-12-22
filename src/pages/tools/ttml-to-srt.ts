import { html } from '../../build/html';
import { converterPage, lineEndingOpt, optCheck } from './_converters';

export const pages = [converterPage({
  slug: 'ttml-to-srt',
  from: ['ttml', 'dfxp'],
  to: 'srt',
  next: ['srt-to-vtt', 'subtitle-sync', 'subtitle-repair'],
  options: (_ctx, ui) => html`
    ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint') })}
    ${optCheck({ opt: 'voicePrefix', label: ui('voicePrefix'), hint: ui('voicePrefixHint') })}
    ${lineEndingOpt(ui)}`
})];
