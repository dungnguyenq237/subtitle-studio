import { html } from '../../build/html';
import { converterPage, lineEndingOpt, optCheck } from './_converters';

export const pages = [converterPage({
  slug: 'ass-to-srt',
  from: ['ass', 'ssa'],
  to: 'srt',
  next: ['subtitle-sync', 'subtitle-repair', 'subtitle-editor'],
  options: (_ctx, ui) => html`
    ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint') })}
    ${optCheck({ opt: 'voicePrefix', label: ui('voicePrefix'), hint: ui('voicePrefixHint') })}
    ${lineEndingOpt(ui)}`
})];
