import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { checkbox, dropzone, field, outputPanel, statusRegion } from '../../build/components';
import { numberInput, outputFormatField, radioGroup, timeInput } from './_timing';

export const pages = [defineToolPage({
  slug: 'split-subtitles',
  entries: ['split'],
  sources: ['src/pages/tools/split-subtitles.ts', 'src/client/entries/split.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'split-source' })}
    ${radioGroup({ name: 'split-method', legend: ui('methodLegend'), options: [
      { value: 'time', label: ui('methodTime'), checked: true },
      { value: 'cue', label: ui('methodCue') },
      { value: 'duration', label: ui('methodDuration') },
      { value: 'count', label: ui('methodCount') },
      { value: 'custom', label: ui('methodCustom') }
    ] })}
    <div class="split-method" data-method="time">
      ${field({ id: 'split-times', label: ui('timesLabel'), hint: ui('timesHint'), control: timeInput('split-times', { placeholder: '10:00, 20:00', hint: true, className: 'split-wide' }) })}
    </div>
    <div class="split-method" data-method="cue" hidden>
      ${field({ id: 'split-cues', label: ui('cuesLabel'), hint: ui('cuesHint'), control: timeInput('split-cues', { placeholder: '5, 9', hint: true, className: 'split-wide' }) })}
    </div>
    <div class="split-method" data-method="duration" hidden>
      ${field({ id: 'split-minutes', label: ui('minutesLabel'), hint: ui('minutesHint'), control: numberInput('split-minutes', { min: 0.5, step: 0.5, value: 10, hint: true }) })}
    </div>
    <div class="split-method" data-method="count" hidden>
      ${field({ id: 'split-parts', label: ui('partsLabel'), hint: ui('partsHint'), control: numberInput('split-parts', { min: 2, max: 100, step: 1, value: 2, hint: true }) })}
    </div>
    <div class="split-method" data-method="custom" hidden>
      <p class="field__hint" id="split-custom-hint">${ui('customHint')}</p>
      <div id="split-custom-table"></div>
    </div>
    ${checkbox({ id: 'split-reset', label: ui('resetLabel'), hint: ui('resetHint') })}
    ${outputFormatField('split-format', ui)}
    ${statusRegion('split-status')}
  </div>
  <div class="workspace__options">
    ${outputPanel(ctx, { id: 'split-output', noPreview: true, title: ui('outputTitle') })}
    <section class="panel" id="split-parts-panel" aria-labelledby="split-parts-title" hidden>
      <h2 class="panel__title" id="split-parts-title">${ui('partsTitle')}</h2>
      <div id="split-parts-list"></div>
    </section>
  </div>
</div>`
})];
