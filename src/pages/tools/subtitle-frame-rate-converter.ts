import { defineToolPage, type UiText } from '../../build/tool-page';
import { html, type Raw } from '../../build/html';
import { dropzone, field, icon, outputPanel, selectControl, statusRegion } from '../../build/components';
import { FRAME_RATES } from '../../core';
import { outputFormatField, previewSection, timeInput } from './_timing';

function rateField(which: 'from' | 'to', ui: UiText, selected: string): Raw {
  const id = `fr-${which}`;
  return html`<div class="field">
  ${field({ id, label: ui(which === 'from' ? 'fromLabel' : 'toLabel'), control: selectControl({ id, options: [
    ...FRAME_RATES.map(r => ({ value: r.label, label: ui('fpsOption', { fps: r.label }), selected: r.label === selected })),
    { value: 'custom', label: ui('customOption') }
  ] }) })}
  <div class="field" id="${id}-custom-wrap" hidden>
    <label class="field__label" for="${id}-custom">${ui(which === 'from' ? 'customFrom' : 'customTo')}</label>
    ${timeInput(`${id}-custom`, { placeholder: '24000/1001', hint: true })}
    <p class="field__hint" id="${id}-custom-hint">${ui('customHint')}</p>
  </div>
</div>`;
}

export const pages = [defineToolPage({
  slug: 'subtitle-frame-rate-converter',
  entries: ['frame-rate'],
  sources: ['src/pages/tools/subtitle-frame-rate-converter.ts', 'src/client/entries/frame-rate.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'fr-source' })}
    <fieldset class="fieldset timing-group">
      <legend>${ui('ratesLegend')}</legend>
      <div class="rate-pair">
        ${rateField('from', ui, '25')}
        <button type="button" class="btn" id="fr-swap" aria-label="${ui('swapLabel')}" title="${ui('swapLabel')}">${icon('arrow-left-right')}<span>${ui('swap')}</span></button>
        ${rateField('to', ui, '23.976')}
      </div>
      <p class="field__hint">${ui('ratesHint')}</p>
    </fieldset>
    <div class="rate-summary" id="fr-summary" aria-live="polite"></div>
    ${outputFormatField('fr-format', ui)}
    ${statusRegion('fr-status')}
  </div>
  ${outputPanel(ctx, { id: 'fr-output', next: ['subtitle-sync', 'subtitle-drift-fixer', 'subtitle-editor', 'subtitle-converter'] })}
</div>
${previewSection('fr-preview', ui)}`
})];
