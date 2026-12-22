import { defineToolPage } from '../../build/tool-page';
import { dropzone, html, icon, outputPanel, statusRegion } from '../../build/components';
import { staticNotice } from './_repair';

export const pages = [defineToolPage({
  slug: 'subtitle-repair',
  entries: ['repair'],
  sources: ['src/pages/tools/subtitle-repair.ts', 'src/client/entries/repair.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'repair-source' })}
    ${statusRegion('repair-status')}
    <section class="panel repair-issues" id="repair-issues" aria-labelledby="repair-issues-title" hidden>
      <h2 class="panel__title" id="repair-issues-title">${ui('issuesTitle')}</h2>
      <p class="field__hint" id="repair-summary"></p>
      <p class="repair-clean" id="repair-clean" hidden>${icon('circle-check', { size: 18 })}<span>${ui('clean')}</span></p>
      <fieldset class="fieldset repair-group" id="repair-safe">
        <legend>${ui('safeTitle')}</legend>
        <p class="field__hint">${ui('safeHint')}</p>
        <div class="repair-group__list" data-kinds></div>
      </fieldset>
      <fieldset class="fieldset repair-group repair-group--judgment" id="repair-judgment">
        <legend>${ui('judgmentTitle')}</legend>
        <p class="field__hint">${ui('judgmentHint')}</p>
        <div class="repair-group__list" data-kinds></div>
      </fieldset>
      ${staticNotice('info', ui('neverDelete'))}
      <div class="workspace__actions">
        <button type="button" class="btn btn--primary" id="repair-apply">${icon('wrench')}<span>${ui('apply')}</span></button>
        <button type="button" class="btn" id="repair-undo" disabled>${icon('undo-2')}<span>${ctx.t('action.undo')}</span></button>
        <button type="button" class="btn btn--ghost" id="repair-reset" disabled>${icon('rotate-ccw')}<span>${ui('resetFixes')}</span></button>
      </div>
      <div class="workspace__actions repair-report">
        <span class="field__hint">${ui('reportLabel')}</span>
        <button type="button" class="btn btn--sm" id="repair-report-txt" disabled>${icon('file-text', { size: 16 })}<span>${ui('reportTxt')}</span></button>
        <button type="button" class="btn btn--sm" id="repair-report-json" disabled>${icon('file-json', { size: 16 })}<span>${ui('reportJson')}</span></button>
      </div>
    </section>
  </div>
  ${outputPanel(ctx, { id: 'repair-result', title: ui('resultTitle'), next: ['subtitle-quality-checker', 'subtitle-editor', 'subtitle-sync', 'subtitle-converter'] })}
</div>
<section class="panel repair-diff" id="repair-diff-panel" aria-labelledby="repair-diff-title" hidden>
  <h2 class="panel__title" id="repair-diff-title">${ui('diffTitle')}</h2>
  <p class="field__hint" id="repair-diff-summary" aria-live="polite"></p>
  <div id="repair-diff"></div>
</section>`
})];
