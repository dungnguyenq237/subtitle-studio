import { defineToolPage, type UiText } from '../../build/tool-page';
import { html, type Raw } from '../../build/html';
import { dropzone, field, outputPanel, selectControl, statusRegion } from '../../build/components';
import { outputFormatField, previewSection, timeInput } from './_timing';

function point(which: 'first' | 'last', ui: UiText): Raw {
  const p = `drift-${which}`;
  return html`<fieldset class="fieldset drift-point">
  <legend>${ui(which === 'first' ? 'firstLegend' : 'lastLegend')}</legend>
  ${field({ id: `${p}-cue`, label: ui('pickCue'), hint: ui('pickCueHint'), control: selectControl({ id: `${p}-cue`, hintId: true, options: [{ value: '', label: ui('pickCueEmpty') }] }) })}
  <div class="drift-point__row">
    ${field({ id: `${p}-orig`, label: ui(which === 'first' ? 'firstOriginal' : 'lastOriginal'), control: timeInput(`${p}-orig`, { placeholder: which === 'first' ? '00:00:05,000' : '00:46:58,000' }) })}
    <button type="button" class="btn btn--sm" id="${p}-use" disabled>${ui(which === 'first' ? 'useFirst' : 'useLast')}</button>
  </div>
  ${field({ id: `${p}-target`, label: ui(which === 'first' ? 'firstTarget' : 'lastTarget'), hint: ui('targetHint'), control: timeInput(`${p}-target`, { placeholder: which === 'first' ? '00:00:04,000' : '00:46:54,000', hint: true }) })}
</fieldset>`;
}

export const pages = [defineToolPage({
  slug: 'subtitle-drift-fixer',
  entries: ['drift-fixer'],
  sources: ['src/pages/tools/subtitle-drift-fixer.ts', 'src/client/entries/drift-fixer.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'drift-source' })}
    <div class="drift-points">
      ${point('first', ui)}
      ${point('last', ui)}
    </div>
    <section class="panel drift-results" id="drift-results" aria-labelledby="drift-results-title" hidden>
      <h2 class="panel__title" id="drift-results-title">${ui('resultsTitle')}</h2>
      <div class="stat-grid">
        <div class="stat"><span class="stat__label">${ui('statOffset')}</span><span class="stat__value" id="drift-stat-offset">–</span></div>
        <div class="stat"><span class="stat__label">${ui('statScale')}</span><span class="stat__value" id="drift-stat-scale">–</span></div>
        <div class="stat"><span class="stat__label">${ui('statStart')}</span><span class="stat__value" id="drift-stat-start">–</span></div>
        <div class="stat"><span class="stat__label">${ui('statEnd')}</span><span class="stat__value" id="drift-stat-end">–</span></div>
      </div>
      <h3 class="field__label">${ui('verifyTitle')}</h3>
      <ul class="verify-list" id="drift-verify"></ul>
    </section>
    <div id="drift-warnings" aria-live="polite"></div>
    ${outputFormatField('drift-format', ui)}
    ${statusRegion('drift-status')}
  </div>
  ${outputPanel(ctx, { id: 'drift-output', next: ['subtitle-sync', 'subtitle-editor', 'subtitle-quality-checker', 'subtitle-converter'] })}
</div>
${previewSection('drift-preview', ui)}`
})];
