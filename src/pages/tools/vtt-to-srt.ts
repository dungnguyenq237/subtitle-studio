import { html } from '../../build/html';
import { converterPage, lineEndingOpt, optCheck } from './_converters';

export const pages = [converterPage({
  slug: 'vtt-to-srt',
  from: ['vtt'],
  to: 'srt',
  next: ['subtitle-sync', 'subtitle-repair', 'subtitle-editor'],
  options: (_ctx, ui) => html`
    ${optCheck({ opt: 'voicePrefix', label: ui('voicePrefix'), hint: ui('voicePrefixHint'), checked: true })}
    ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint') })}
    ${lineEndingOpt(ui)}`
})];
