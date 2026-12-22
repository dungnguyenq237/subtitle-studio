import { defineToolPage } from '../../build/tool-page';
import { dropzone, field, html, icon, selectControl, statusRegion } from '../../build/components';
import { DEFAULT_THRESHOLDS as D } from '../../core';
import { numberField, staticNotice } from './_repair';

export const pages = [defineToolPage({
  slug: 'subtitle-quality-checker',
  entries: ['quality'],
  sources: ['src/pages/tools/subtitle-quality-checker.ts', 'src/client/entries/quality.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'quality-source' })}
    ${statusRegion('quality-status')}
    <fieldset class="fieldset quality-thresholds">
      <legend>${ui('thresholdsTitle')}</legend>
      <div class="controls">
        ${field({ id: 'q-preset', label: ui('presetLabel'), hint: ui('presetHint'), control: selectControl({ id: 'q-preset', hintId: true, options: [
          { value: 'general', label: ui('preset.general'), selected: true },
          { value: 'children', label: ui('preset.children') },
          { value: 'fast', label: ui('preset.fast') },
          { value: 'custom', label: ui('preset.custom') }
        ] }) })}
      </div>
      <div class="controls quality-thresholds__grid">
        ${numberField({ id: 'q-maxCps', label: ui('th.maxCps'), value: D.maxCps, min: 1, max: 60, step: 0.5 })}
        ${numberField({ id: 'q-maxCpl', label: ui('th.maxCpl'), value: D.maxCpl, min: 10, max: 120 })}
        ${numberField({ id: 'q-maxLines', label: ui('th.maxLines'), value: D.maxLines, min: 1, max: 6 })}
        ${numberField({ id: 'q-minDurationMs', label: ui('th.minDurationMs'), value: D.minDurationMs, min: 0, max: 10000, step: 1 })}
        ${numberField({ id: 'q-maxDurationMs', label: ui('th.maxDurationMs'), value: D.maxDurationMs, min: 500, max: 60000, step: 1 })}
        ${numberField({ id: 'q-minGapMs', label: ui('th.minGapMs'), value: D.minGapMs, min: 0, max: 2000, step: 1 })}
        ${numberField({ id: 'q-maxWpm', label: ui('th.maxWpm'), value: D.maxWpm, min: 60, max: 600 })}
      </div>
      <div class="workspace__actions">
        <button type="button" class="btn btn--sm btn--ghost" id="q-defaults">${icon('rotate-ccw', { size: 16 })}<span>${ui('restoreDefaults')}</span></button>
      </div>
      ${staticNotice('info', ui('thresholdNote'))}
    </fieldset>
  </div>
  <section class="panel quality-summary" id="quality-summary" aria-labelledby="quality-summary-title" hidden>
    <h2 class="panel__title" id="quality-summary-title">${ui('summaryTitle')}</h2>
    <div class="stat-grid" id="quality-stats"></div>
    <div id="quality-diagnostics" class="quality-diagnostics"></div>
    <h3 class="quality-subtitle">${ui('suggestionsTitle')}</h3>
    <ul class="bullets quality-suggestions" id="quality-suggestions"></ul>
    <div class="workspace__actions quality-export">
      <span class="field__hint">${ui('exportLabel')}</span>
      <button type="button" class="btn btn--sm" id="quality-csv" disabled>${icon('file-text', { size: 16 })}<span>${ui('exportCsv')}</span></button>
      <button type="button" class="btn btn--sm" id="quality-json" disabled>${icon('file-json', { size: 16 })}<span>${ui('exportJson')}</span></button>
    </div>
  </section>
</div>
<section class="panel quality-problems" id="quality-problems" aria-labelledby="quality-problems-title" hidden>
  <h2 class="panel__title" id="quality-problems-title">${ui('problemsTitle')}</h2>
  <div class="quality-problems__layout">
    <div class="quality-problems__list">
      ${field({ id: 'quality-filter', label: ui('filterLabel'), control: selectControl({ id: 'quality-filter', options: [{ value: 'all', label: ui('filterAllPlain') }] }) })}
      <p class="field__hint" id="quality-problem-count" aria-live="polite"></p>
      <ul class="problem-list" id="quality-problem-list"></ul>
    </div>
    <div class="quality-problems__table">
      <div class="quality-table-nav">
        <span class="field__hint" id="quality-range"></span>
        <button type="button" class="btn btn--sm" id="quality-prev" disabled>${ui('prevCues')}</button>
        <button type="button" class="btn btn--sm" id="quality-next" disabled>${ui('nextCues')}</button>
      </div>
      <div id="quality-table"></div>
    </div>
  </div>
</section>`
})];
