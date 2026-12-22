import { defineToolPage } from '../../build/tool-page';
import { checkbox, dropzone, field, html, outputPanel, selectControl, statusRegion } from '../../build/components';
import { SUPPORTED_ENCODINGS } from '../../core';
import { staticNotice } from './_repair';

export const pages = [defineToolPage({
  slug: 'subtitle-encoding-fixer',
  entries: ['encoding'],
  sources: ['src/pages/tools/subtitle-encoding-fixer.ts', 'src/client/entries/encoding.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid">
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'encoding-source' })}
    ${statusRegion('encoding-status')}
    <section class="panel encoding-panel" id="encoding-panel" aria-labelledby="encoding-panel-title" hidden>
      <h2 class="panel__title" id="encoding-panel-title">${ui('panelTitle')}</h2>
      <p class="field__hint encoding-bom-note" id="encoding-bom-note" hidden></p>
      <p class="field__hint" id="encoding-paste-note" hidden>${ui('pasteNote')}</p>
      <fieldset class="fieldset encoding-candidates" id="encoding-candidates-group">
        <legend>${ui('candidatesTitle')}</legend>
        <p class="field__hint">${ui('candidatesHint')}</p>
        <div class="enc-cards" id="encoding-candidates"></div>
      </fieldset>
      <div id="encoding-manual">
        ${field({ id: 'encoding-select', label: ui('manualLabel'), hint: ui('manualHint'), control: selectControl({ id: 'encoding-select', hintId: true, options: SUPPORTED_ENCODINGS.map(e => ({ value: e, label: ui(`enc.${e}`), selected: e === 'utf-8' })) }) })}
      </div>
      ${checkbox({ id: 'encoding-mojibake', label: ui('mojibakeLabel'), hint: ui('mojibakeHint') })}
      ${checkbox({ id: 'encoding-bom', label: ui('bomLabel'), hint: ui('bomHint') })}
      ${staticNotice('info', ui('vietnameseNote'), ui('vietnameseTitle'))}
    </section>
  </div>
  ${outputPanel(ctx, { id: 'encoding-result', title: ui('resultTitle'), next: ['subtitle-repair', 'subtitle-converter', 'subtitle-quality-checker', 'subtitle-editor'] })}
</div>`
})];
