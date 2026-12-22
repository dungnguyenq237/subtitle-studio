import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { dropzone, field, icon, outputPanel, statusRegion } from '../../build/components';
import { numberInput, outputFormatField, previewSection, radioGroup } from './_timing';

export const pages = [defineToolPage({
  slug: 'merge-subtitles',
  entries: ['merge'],
  sources: ['src/pages/tools/merge-subtitles.ts', 'src/client/entries/merge.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'merge-source', multiple: true })}

    <section class="panel" aria-labelledby="merge-files-title">
      <h2 class="panel__title" id="merge-files-title">${ui('filesTitle')}</h2>
      <p class="field__hint" id="merge-files-hint">${ui('filesHint')}</p>
      <p class="merge-empty" id="merge-empty">${ui('filesEmpty')}</p>
      <ol class="merge-list" id="merge-list" aria-describedby="merge-files-hint"></ol>
    </section>

    ${radioGroup({ name: 'merge-mode', legend: ui('modeLegend'), options: [
      { value: 'sequential', label: ui('modeSequential'), hint: ui('modeSequentialHint'), checked: true },
      { value: 'timeline', label: ui('modeTimeline'), hint: ui('modeTimelineHint') }
    ] })}
    <div id="merge-gap-wrap">
      ${field({ id: 'merge-gap', label: ui('gapLabel'), hint: ui('gapHint'), control: numberInput('merge-gap', { min: 0, max: 3600000, step: 100, value: 1000, hint: true }) })}
    </div>

    ${outputFormatField('merge-format', ui, 'keepFirst')}
    <div id="merge-conflicts" aria-live="polite"></div>
    ${statusRegion('merge-status')}
  </div>
  ${outputPanel(ctx, { id: 'merge-output', next: ['subtitle-repair', 'subtitle-sync', 'subtitle-editor', 'split-subtitles'] })}
</div>
${previewSection('merge-preview', ui, { timeline: false })}
<template id="merge-item-template">
  <li class="merge-item">
    <span class="merge-item__handle" data-handle title="${ui('dragHint')}" aria-hidden="true">${icon('grip-vertical', { size: 18 })}</span>
    <div class="merge-item__info">
      <span class="merge-item__name" data-name data-user-content></span>
      <span class="merge-item__meta" data-meta></span>
    </div>
    <div class="merge-item__actions">
      <button type="button" class="icon-btn" data-move="-1">${icon('arrow-up', { size: 18 })}</button>
      <button type="button" class="icon-btn" data-move="1">${icon('arrow-down', { size: 18 })}</button>
      <button type="button" class="icon-btn btn--danger" data-remove>${icon('trash-2', { size: 18 })}</button>
    </div>
    <div class="merge-item__offset">
      <label class="field__label" data-offset-label></label>
      <input type="text" class="input input--time" data-offset value="0" autocomplete="off" spellcheck="false" dir="ltr">
      <span class="field__hint" data-offset-hint>${ui('offsetHint')}</span>
    </div>
  </li>
</template>`
})];
