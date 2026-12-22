import { html, type Raw } from '../../build/html';
import type { UiText } from '../../build/tool-page';
import { converterPage, lineEndingOpt, optCheck, optSelect } from './_converters';

const SOURCES = [
  { value: 'srt', key: 'fmtSrt' }, { value: 'vtt', key: 'fmtVtt' }, { value: 'ass', key: 'fmtAss' }, { value: 'ssa', key: 'fmtSsa' },
  { value: 'sbv', key: 'fmtSbv' }, { value: 'ttml', key: 'fmtTtml' }, { value: 'dfxp', key: 'fmtDfxp' }, { value: 'txt', key: 'fmtTxt' }
];
const TARGETS = [
  { value: 'srt', key: 'fmtSrt' }, { value: 'vtt', key: 'fmtVtt' }, { value: 'ass', key: 'fmtAss' }, { value: 'sbv', key: 'fmtSbv' },
  { value: 'ttml', key: 'fmtTtml' }, { value: 'txt', key: 'fmtTxt' }, { value: 'csv', key: 'fmtCsv' }, { value: 'json', key: 'fmtJson' }
];

/** y = supported, p = partial / player-dependent, n = not representable. Note keys live in the content ui object. */
type Cap = ['y' | 'p' | 'n', string?];
const FEATURES = ['capTiming', 'capMultiline', 'capBasic', 'capStyle', 'capPosition', 'capSpeaker', 'capIds', 'capComments'] as const;
const MATRIX: { format: string; caps: Record<typeof FEATURES[number], Cap> }[] = [
  { format: 'SRT', caps: {
    capTiming: ['y', 'noteMs'], capMultiline: ['y'], capBasic: ['y', 'noteTags'], capStyle: ['p', 'noteFont'],
    capPosition: ['p', 'noteAn'], capSpeaker: ['n', 'noteAsText'], capIds: ['p', 'noteSeq'], capComments: ['n'] } },
  { format: 'WebVTT', caps: {
    capTiming: ['y', 'noteMs'], capMultiline: ['y'], capBasic: ['y', 'noteTags'], capStyle: ['p', 'noteCss'],
    capPosition: ['y', 'noteSettings'], capSpeaker: ['y', 'noteVoice'], capIds: ['y', 'noteAnyId'], capComments: ['y', 'noteNote'] } },
  { format: 'ASS / SSA', caps: {
    capTiming: ['y', 'noteCs'], capMultiline: ['y', 'noteBreakN'], capBasic: ['y', 'noteOverride'], capStyle: ['y', 'noteStyles'],
    capPosition: ['y', 'notePos'], capSpeaker: ['y', 'noteNameField'], capIds: ['n'], capComments: ['y', 'noteCommentEvt'] } },
  { format: 'SBV', caps: {
    capTiming: ['y', 'noteMs'], capMultiline: ['y'], capBasic: ['n'], capStyle: ['n'],
    capPosition: ['n'], capSpeaker: ['n', 'noteAsText'], capIds: ['n'], capComments: ['n'] } },
  { format: 'TTML / DFXP', caps: {
    capTiming: ['y', 'noteClock'], capMultiline: ['y', 'noteBr'], capBasic: ['y', 'noteTts'], capStyle: ['y', 'noteTts'],
    capPosition: ['y', 'noteRegions'], capSpeaker: ['p', 'noteAgent'], capIds: ['y', 'noteXmlId'], capComments: ['p', 'noteXmlComment'] } },
  { format: 'TXT', caps: {
    capTiming: ['n'], capMultiline: ['y'], capBasic: ['n'], capStyle: ['n'],
    capPosition: ['n'], capSpeaker: ['n', 'noteAsText'], capIds: ['n'], capComments: ['n'] } }
];
const SYMBOL = { y: '✓', p: '◐', n: '✗' } as const;
const WORD = { y: 'capYes', p: 'capPartial', n: 'capNo' } as const;

function matrix(ui: UiText): Raw {
  return html`<section class="panel" aria-labelledby="matrix-title">
  <h2 class="panel__title" id="matrix-title">${ui('matrixTitle')}</h2>
  <p class="field__hint">${ui('matrixIntro')}</p>
  <div class="table-wrap converter-matrix-wrap" tabindex="0" role="region" aria-labelledby="matrix-title">
    <table class="table converter-matrix">
      <caption class="visually-hidden">${ui('matrixCaption')}</caption>
      <thead><tr><th scope="col">${ui('matrixFeature')}</th>${MATRIX.map(m => html`<th scope="col">${m.format}</th>`)}</tr></thead>
      <tbody>${FEATURES.map(feature => html`<tr><th scope="row">${ui(feature)}</th>${MATRIX.map(m => {
        const [level, note] = m.caps[feature];
        return html`<td><span class="cap cap--${level}"><span aria-hidden="true">${SYMBOL[level]}</span> ${ui(WORD[level])}</span>${note ? html`<span class="cap__note">${ui(note)}</span>` : ''}</td>`;
      })}</tr>`)}</tbody>
    </table>
  </div>
  <p class="field__hint">${ui('matrixFootnote')}</p>
</section>`;
}

export const pages = [converterPage({
  slug: 'subtitle-converter',
  from: [],
  to: null,
  next: ['subtitle-sync', 'subtitle-editor', 'subtitle-quality-checker'],
  options: (ctx, ui) => html`
    <div class="field">
      <label class="field__label" for="opt-source">${ctx.t('format.source')}</label>
      <select class="select" id="opt-source" data-opt="source" data-persist="false" aria-describedby="opt-source-hint">
        <option value="auto" selected>${ctx.t('format.auto')}</option>
        ${SOURCES.map(s => html`<option value="${s.value}">${ui(s.key)}</option>`)}
      </select>
      <p class="field__hint" id="opt-source-hint" data-detected>${ui('sourceHint')}</p>
    </div>
    ${optSelect({ opt: 'target', label: ctx.t('format.target'), hint: ui('targetHint'), value: 'srt', options: TARGETS.map(f => ({ value: f.value, label: ui(f.key) })) })}
    ${optCheck({ opt: 'keepIds', label: ui('keepIds'), hint: ui('keepIdsHint'), showFor: 'vtt' })}
    ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint'), showFor: 'srt,vtt,ass,ttml,txt,csv,json' })}
    ${optCheck({ opt: 'keepSpeakers', label: ui('keepSpeakers'), checked: true, showFor: 'txt' })}
    ${optCheck({ opt: 'mergeParagraphs', label: ui('mergeParagraphs'), showFor: 'txt' })}
    ${optCheck({ opt: 'dedupeRolling', label: ui('dedupeRolling'), showFor: 'txt' })}
    ${lineEndingOpt(ui)}
    ${optCheck({ opt: 'bom', label: ui('bom'), hint: ui('bomHint') })}`,
  after: (_ctx, ui) => matrix(ui)
})];
