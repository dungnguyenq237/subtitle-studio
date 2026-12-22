import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { checkbox, dropzone, field, outputPanel, selectControl, statusRegion } from '../../build/components';
import { icon } from '../../build/icons';
import { segmented, stepHeading } from './_language';

/** Languages offered for the optional on-device translator (BCP-47). The browser decides which pairs work. */
const ON_DEVICE_LANGUAGES = [
  'ar', 'bg', 'bn', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko',
  'lt', 'mr', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'ta', 'te', 'th', 'tr', 'uk', 'vi', 'zh', 'zh-Hant'
];

function languageOptions(locale: string, selected: string) {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale, 'en'], { type: 'language' }); } catch { names = null; }
  return ON_DEVICE_LANGUAGES
    .map(code => ({ value: code, label: `${names?.of(code) ?? code} (${code})`, selected: code === selected }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

export const pages = [defineToolPage({
  slug: 'subtitle-translator',
  entries: ['translator'],
  sources: ['src/pages/tools/_language.ts', 'src/client/entries/translator.ts'],
  workspace: (ctx, ui) => html`
<section class="panel lang-panel" aria-labelledby="step-load">
  ${stepHeading('step-load', 1, ui('stepLoad'))}
  ${dropzone(ctx, { id: 'source' })}
  ${statusRegion('status')}
  <div id="draft-restore" hidden></div>
</section>

<section class="panel lang-panel" id="export-panel" aria-labelledby="step-export" hidden>
  ${stepHeading('step-export', 2, ui('stepExport'))}
  <p>${ui('exportIntro')}</p>
  <ul class="bullets lang-tips">
    <li>${ui('exportTipMarkers')}</li>
    <li>${ui('exportTipOrder')}</li>
    <li>${ui('exportTipPrivacy')}</li>
  </ul>
  ${segmented({ name: 'export-format', legend: ui('exportFormatLegend'), hint: ui('exportFormatHint'), options: [
    { value: 'txt', label: ui('exportTxt'), checked: true },
    { value: 'json', label: ui('exportJson') }
  ] })}
  <div class="workspace__actions">
    <button type="button" class="btn btn--primary" id="export-download">${icon('download')}<span>${ui('exportDownload')}</span></button>
    <button type="button" class="btn" id="export-copy">${icon('copy')}<span>${ui('exportCopy')}</span></button>
  </div>
  <details class="lang-details">
    <summary>${ui('exportPreview')}</summary>
    <pre class="output__code" id="export-preview" tabindex="0" data-user-content dir="auto"></pre>
  </details>
  ${statusRegion('export-status')}
</section>

<section class="panel lang-panel" id="import-panel" aria-labelledby="step-import" hidden>
  ${stepHeading('step-import', 3, ui('stepImport'))}
  <p>${ui('importIntro')}</p>
  ${dropzone(ctx, { id: 'translated', compact: true, sample: false, title: ui('importTitle'), hint: ui('importHint'), label: ui('importTitle'), accept: '.txt,.json,.srt,.vtt,text/plain,application/json' })}
  ${statusRegion('import-status')}
  <div id="import-report"></div>
</section>

<section class="panel lang-panel" id="ondevice-panel" aria-labelledby="ondevice-title" hidden>
  <h2 class="lang-step" id="ondevice-title"><span class="lang-step__num lang-step__num--optional" aria-hidden="true">${icon('cpu', { size: 16 })}</span><span>${ui('onDeviceTitle')}</span></h2>
  <p class="notice notice--info lang-ondevice-note" id="ondevice-unavailable" hidden>${icon('info', { size: 18 })}<span>${ui('onDeviceUnavailable')}</span></p>
  <div id="ondevice-controls" hidden>
    <p class="notice notice--warning lang-ondevice-note">${icon('triangle-alert', { size: 18 })}<span>${ui('onDeviceLabel')}</span></p>
    <div class="controls">
      ${field({ id: 'od-source', label: ui('onDeviceSource'), control: selectControl({ id: 'od-source', options: languageOptions(ctx.locale, 'en') }) })}
      ${field({ id: 'od-target', label: ui('onDeviceTarget'), control: selectControl({ id: 'od-target', options: languageOptions(ctx.locale, 'vi') }) })}
    </div>
    ${checkbox({ id: 'od-only-missing', label: ui('onDeviceOnlyMissing'), checked: true })}
    <div class="workspace__actions">
      <button type="button" class="btn btn--ghost" id="od-detect" hidden>${ui('onDeviceDetect')}</button>
      <button type="button" class="btn btn--primary" id="od-start">${ui('onDeviceStart')}</button>
      <button type="button" class="btn" id="od-cancel" hidden>${ctx.t('action.cancel')}</button>
    </div>
    <progress class="progress" id="od-progress" max="1" value="0" hidden aria-labelledby="ondevice-title"></progress>
    ${statusRegion('od-status')}
  </div>
</section>

<section class="panel lang-panel" id="editor-panel" aria-labelledby="step-edit" hidden>
  ${stepHeading('step-edit', 4, ui('stepEdit'))}
  <div class="lang-progress">
    <p class="lang-progress__text" id="progress-text" aria-live="polite"></p>
    <progress class="progress" id="progress-bar" max="1" value="0" aria-labelledby="progress-text"></progress>
  </div>
  <div class="lang-toolbar">
    ${checkbox({ id: 'missing-only', label: ui('missingOnly') })}
    <button type="button" class="btn btn--sm" id="next-missing">${ui('nextMissing')}</button>
  </div>
  <p class="field__hint">${ui('editorHint')}</p>
  <div id="editor-table"></div>
</section>

<section class="panel lang-panel" id="build-panel" aria-labelledby="step-build" hidden>
  ${stepHeading('step-build', 5, ui('stepBuild'))}
  <div class="lang-build">
    <div class="lang-build__group">
      <h3 class="lang-build__title">${ui('buildTranslatedTitle')}</h3>
      <div class="controls">
        ${field({ id: 'out-format', label: ctx.t('format.target'), control: selectControl({ id: 'out-format', options: [
          { value: 'source', label: ui('formatSame'), selected: true },
          { value: 'srt', label: 'SRT' }, { value: 'vtt', label: 'WebVTT' }, { value: 'ass', label: 'ASS' },
          { value: 'sbv', label: 'SBV' }, { value: 'ttml', label: 'TTML' }, { value: 'txt', label: 'TXT' }
        ] }) })}
        ${field({ id: 'untranslated', label: ui('untranslatedLabel'), control: selectControl({ id: 'untranslated', options: [
          { value: 'keep', label: ui('untranslatedKeep'), selected: true },
          { value: 'skip', label: ui('untranslatedSkip') }
        ] }) })}
      </div>
      <button type="button" class="btn btn--primary" id="build-translated">${ui('buildTranslated')}</button>
    </div>
    <div class="lang-build__group">
      <h3 class="lang-build__title">${ui('buildBilingualTitle')}</h3>
      <div class="controls">
        ${field({ id: 'bi-format', label: ctx.t('format.target'), control: selectControl({ id: 'bi-format', options: [
          { value: 'srt', label: 'SRT', selected: true }, { value: 'ass', label: 'ASS' }, { value: 'vtt', label: 'WebVTT' }
        ] }) })}
        ${field({ id: 'bi-order', label: ui('biOrderLabel'), control: selectControl({ id: 'bi-order', options: [
          { value: 'original', label: ui('biOrderOriginal'), selected: true },
          { value: 'translation', label: ui('biOrderTranslation') }
        ] }) })}
      </div>
      <button type="button" class="btn" id="build-bilingual">${ui('buildBilingual')}</button>
    </div>
  </div>
  <div class="lang-draft">
    <p class="field__hint">${ui('draftHint')}</p>
    <div class="workspace__actions">
      <button type="button" class="btn btn--sm" id="save-draft">${ui('draftSave')}</button>
      <button type="button" class="btn btn--sm btn--ghost btn--danger" id="delete-draft" hidden>${ui('draftDelete')}</button>
    </div>
    ${statusRegion('draft-status')}
  </div>
</section>

${outputPanel(ctx, { id: 'result', title: ui('resultTitle'), next: ['subtitle-editor', 'subtitle-quality-checker', 'bilingual-subtitles', 'subtitle-sync'] })}`
})];
