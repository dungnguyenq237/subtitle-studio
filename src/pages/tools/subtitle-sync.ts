import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { dropzone, field, icon, outputPanel, statusRegion } from '../../build/components';
import { numberInput, outputFormatField, previewSection, radioGroup, timeInput } from './_timing';

export const pages = [defineToolPage({
  slug: 'subtitle-sync',
  entries: ['subtitle-sync'],
  sources: ['src/pages/tools/subtitle-sync.ts', 'src/client/entries/subtitle-sync.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'sync-source' })}

    <fieldset class="fieldset timing-group">
      <legend>${ui('offsetLegend')}</legend>
      ${field({ id: 'sync-offset', label: ui('offsetLabel'), hint: ui('offsetHint'), control: timeInput('sync-offset', { value: '0', placeholder: '-2.5', hint: true }) })}
      <div class="timing-steps">
        <div class="workspace__actions">
          <button type="button" class="btn" data-step="-1">${icon('rewind')}<span data-step-label="-1">${ui('earlierBy', { step: '0.5' })}</span></button>
          <button type="button" class="btn" data-step="1">${icon('fast-forward')}<span data-step-label="1">${ui('laterBy', { step: '0.5' })}</span></button>
        </div>
        ${radioGroup({ name: 'sync-step', legend: ui('stepLegend'), segmented: true, className: 'fieldset--bare', options: [
          { value: '100', label: ui('step100') }, { value: '500', label: ui('step500'), checked: true }, { value: '1000', label: ui('step1000') }
        ] })}
      </div>
      <p class="timing-readout"><output id="sync-readout" for="sync-offset" aria-live="polite">${ui('noShift')}</output></p>
    </fieldset>

    <details class="timing-details" id="sync-calc">
      <summary>${icon('calculator', { size: 18 })}<span>${ui('calcTitle')}</span></summary>
      <div class="timing-details__body">
        <p class="field__hint">${ui('calcIntro')}</p>
        <div class="controls">
          ${field({ id: 'calc-current', label: ui('calcCurrent'), hint: ui('calcCurrentHint'), control: timeInput('calc-current', { placeholder: '00:00:06,000', hint: true }) })}
          ${field({ id: 'calc-correct', label: ui('calcCorrect'), hint: ui('calcCorrectHint'), control: timeInput('calc-correct', { placeholder: '00:00:04,000', hint: true }) })}
        </div>
        <p class="timing-readout"><output id="calc-result" for="calc-current calc-correct" aria-live="polite">${ui('calcEmpty')}</output></p>
        <div class="workspace__actions">
          <button type="button" class="btn btn--sm" id="calc-first" disabled>${ui('calcUseFirst')}</button>
          <button type="button" class="btn btn--primary btn--sm" id="calc-apply" disabled>${ui('calcApply')}</button>
        </div>
      </div>
    </details>

    <fieldset class="fieldset timing-group">
      <legend>${ui('rangeLegend')}</legend>
      ${radioGroup({ name: 'sync-scope', legend: ui('rangeScope'), className: 'fieldset--bare', options: [
        { value: 'all', label: ui('rangeAll'), checked: true }, { value: 'range', label: ui('rangePart') }
      ] })}
      <div class="controls" id="sync-range" hidden>
        ${field({ id: 'sync-from', label: ui('rangeFrom'), control: numberInput('sync-from', { min: 1, step: 1, value: 1 }) })}
        ${field({ id: 'sync-to', label: ui('rangeTo'), control: numberInput('sync-to', { min: 1, step: 1, value: 1 }) })}
      </div>
      <p class="field__hint" id="sync-range-hint" hidden>${ui('rangeHint')}</p>
    </fieldset>

    ${radioGroup({ name: 'sync-negative', legend: ui('negativeLegend'), hint: ui('negativeHint'), options: [
      { value: 'clamp', label: ui('negativeClampLabel'), hint: ui('negativeClampHint'), checked: true },
      { value: 'drop', label: ui('negativeDropLabel'), hint: ui('negativeDropHint') }
    ] })}
    <div id="sync-negative-note" aria-live="polite"></div>

    ${outputFormatField('sync-format', ui)}
    ${statusRegion('sync-status')}
  </div>
  ${outputPanel(ctx, { id: 'sync-output', next: ['subtitle-drift-fixer', 'subtitle-editor', 'subtitle-quality-checker', 'subtitle-converter'] })}
</div>
${previewSection('sync-preview', ui)}`
})];
