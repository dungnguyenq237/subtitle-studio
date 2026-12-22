import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { checkbox, dropzone, field, outputPanel, selectControl, statusRegion } from '../../build/components';
import { colorField, numberField, segmented } from './_language';

export const pages = [defineToolPage({
  slug: 'bilingual-subtitles',
  entries: ['bilingual'],
  sources: ['src/pages/tools/_language.ts', 'src/client/entries/bilingual.ts'],
  workspace: (ctx, ui) => html`
<div class="lang-tracks">
  <div class="lang-track">
    <p class="lang-track__label"><span class="badge badge--accent">1</span> ${ui('primaryLabel')}</p>
    ${dropzone(ctx, { id: 'primary', title: ui('primaryTitle'), label: ui('primaryLabel') })}
  </div>
  <div class="lang-track">
    <p class="lang-track__label"><span class="badge badge--accent">2</span> ${ui('secondaryLabel')}</p>
    ${dropzone(ctx, { id: 'secondary', title: ui('secondaryTitle'), label: ui('secondaryLabel'), compact: true, hint: ui('secondaryHint') })}
  </div>
</div>
${statusRegion('status')}
<div class="panel lang-options">
  <h2 class="panel__title">${ui('optionsTitle')}</h2>
  <div class="controls">
    ${segmented({ name: 'match', legend: ui('matchLegend'), hint: ui('matchHint'), options: [
      { value: 'time', label: ui('matchTime'), checked: true },
      { value: 'index', label: ui('matchIndex') }
    ] })}
    ${numberField({ id: 'tolerance', label: ui('toleranceLabel'), value: 500, min: 0, max: 10000, step: 50, suffix: 'ms', hint: ui('toleranceHint') })}
    ${field({ id: 'order', label: ui('orderLabel'), control: selectControl({ id: 'order', options: [
      { value: 'primary', label: ui('orderPrimary'), selected: true },
      { value: 'secondary', label: ui('orderSecondary') }
    ] }) })}
    ${field({ id: 'out-format', label: ctx.t('format.target'), hint: ui('formatHint'), control: selectControl({ id: 'out-format', hintId: true, options: [
      { value: 'srt', label: 'SRT', selected: true },
      { value: 'ass', label: 'ASS' },
      { value: 'vtt', label: 'WebVTT' }
    ] }) })}
  </div>
  <div class="lang-options__row">
    ${checkbox({ id: 'use-colors', label: ui('colorsLabel'), hint: ui('colorsHint') })}
    <div class="lang-colors" id="colors" hidden>
      ${colorField({ id: 'color-primary', label: ui('colorPrimary'), value: '#ffffff' })}
      ${colorField({ id: 'color-secondary', label: ui('colorSecondary'), value: '#ffd75e' })}
    </div>
  </div>
  ${checkbox({ id: 'keep-unmatched', label: ui('keepUnmatchedLabel'), checked: true, hint: ui('keepUnmatchedHint') })}
</div>
<section class="panel lang-align" id="alignment" aria-labelledby="alignment-title" hidden>
  <div class="lang-align__head">
    <h2 class="panel__title" id="alignment-title">${ui('alignTitle')}</h2>
    <button type="button" class="btn btn--sm btn--ghost" id="realign">${ui('realign')}</button>
  </div>
  <p class="field__hint">${ui('alignHint')}</p>
  <div class="stat-grid" id="align-stats" aria-live="polite"></div>
  ${checkbox({ id: 'shift-following', label: ui('shiftFollowingLabel'), hint: ui('shiftFollowingHint') })}
  <div id="align-table"></div>
</section>
${outputPanel(ctx, { id: 'result', title: ui('resultTitle'), next: ['subtitle-editor', 'subtitle-sync', 'subtitle-quality-checker', 'subtitle-converter'] })}`
})];
