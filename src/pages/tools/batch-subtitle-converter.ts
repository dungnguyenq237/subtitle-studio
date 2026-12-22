import { defineToolPage } from '../../build/tool-page';
import { checkbox, dropzone, field, html, icon, selectControl, statusRegion } from '../../build/components';
import { formatBytes } from '../../build/i18n';
import { numberField, staticNotice } from './_repair';

const FORMATS = ['srt', 'vtt', 'ass', 'sbv', 'ttml', 'txt', 'csv', 'json'];

export const pages = [defineToolPage({
  slug: 'batch-subtitle-converter',
  entries: ['batch'],
  sources: ['src/pages/tools/batch-subtitle-converter.ts', 'src/client/entries/batch.ts', 'src/workers/convert.worker.ts'],
  workspace: (ctx, ui) => html`
<div class="batch" id="batch-root" data-max-batch-bytes="${ctx.site.maxBatchBytes}">
  <div class="workspace__grid">
    <div class="workspace__options">
      ${dropzone(ctx, { id: 'batch-source', multiple: true, hint: ui('dropHint', { size: formatBytes(ctx.site.maxFileBytes), total: formatBytes(ctx.site.maxBatchBytes), count: 500 }) })}
      ${statusRegion('batch-status')}
    </div>
    <fieldset class="fieldset batch-settings">
      <legend>${ui('settingsTitle')}</legend>
      <div class="controls">
        ${field({ id: 'batch-target', label: ctx.t('format.target'), control: selectControl({ id: 'batch-target', options: FORMATS.map(f => ({ value: f, label: ui(`fmt.${f}`), selected: f === 'vtt' })) }) })}
        ${numberField({ id: 'batch-offset', label: ui('offsetLabel'), value: 0, min: -86400000, max: 86400000, step: 1, hint: ui('offsetHint') })}
        ${field({ id: 'batch-eol', label: ui('eolLabel'), control: selectControl({ id: 'batch-eol', options: [
          { value: 'lf', label: ui('eol.lf'), selected: true },
          { value: 'crlf', label: ui('eol.crlf') }
        ] }) })}
      </div>
      ${checkbox({ id: 'batch-bom', label: ui('bomLabel'), hint: ui('bomHint') })}
      <div class="workspace__actions">
        <button type="button" class="btn btn--primary" id="batch-convert" disabled>${icon('play')}<span>${ui('convertAll')}</span></button>
        <button type="button" class="btn btn--danger" id="batch-cancel" hidden disabled>${icon('square')}<span>${ctx.t('action.cancel')}</span></button>
        <button type="button" class="btn" id="batch-retry" disabled>${icon('refresh-cw')}<span>${ui('retry')}</span></button>
      </div>
      <div class="batch-progress">
        <progress class="progress" id="batch-progress" max="1" value="0" aria-labelledby="batch-progress-text"></progress>
        <p class="field__hint" id="batch-progress-text" aria-live="polite"></p>
      </div>
      <p class="field__hint" id="batch-mode" hidden>${ui('fallbackNote')}</p>
    </fieldset>
  </div>
  <section class="panel batch-files" id="batch-files" aria-labelledby="batch-files-title" hidden>
    <div class="batch-files__head">
      <h2 class="panel__title" id="batch-files-title">${ui('filesTitle')}</h2>
      <p class="field__hint" id="batch-totals" aria-live="polite"></p>
    </div>
    <div class="table-wrap" role="region" tabindex="0" aria-labelledby="batch-files-title">
      <table class="table batch-table">
        <thead><tr>
          <th scope="col">${ui('col.file')}</th>
          <th scope="col">${ui('col.detected')}</th>
          <th scope="col">${ui('col.target')}</th>
          <th scope="col">${ctx.t('cue.status')}</th>
          <th scope="col"><span class="visually-hidden">${ui('col.actions')}</span></th>
        </tr></thead>
        <tbody id="batch-rows"></tbody>
      </table>
    </div>
    <div class="workspace__actions">
      <button type="button" class="btn btn--primary" id="batch-zip" disabled>${icon('download')}<span>${ui('downloadZip')}</span></button>
      <button type="button" class="btn btn--ghost" id="batch-clear" disabled>${icon('x')}<span>${ui('clearList')}</span></button>
    </div>
    ${staticNotice('info', ui('memoryNote'))}
  </section>
</div>`
})];
