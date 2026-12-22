import { html } from '../../build/html';
import { converterPage, optCheck } from './_converters';

export const pages = [converterPage({
  slug: 'vtt-to-txt',
  from: ['vtt'],
  to: 'txt',
  options: (_ctx, ui) => html`
    ${optCheck({ opt: 'dedupeRolling', label: ui('dedupeRolling'), hint: ui('dedupeRollingHint'), checked: true })}
    ${optCheck({ opt: 'mergeParagraphs', label: ui('mergeParagraphs'), hint: ui('mergeParagraphsHint') })}
    ${optCheck({ opt: 'keepSpeakers', label: ui('keepSpeakers'), hint: ui('keepSpeakersHint'), checked: true })}
    ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint'), checked: true })}`
})];
