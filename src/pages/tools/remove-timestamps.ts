import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { dropzone, outputPanel, statusRegion } from '../../build/components';
import { formatBytes } from '../../build/i18n';
import { optCheck, optionsPanel, previewPanel } from './_converters';

export const pages = [defineToolPage({
  slug: 'remove-timestamps',
  entries: ['remove-timestamps'],
  sources: ['src/pages/tools/_converters.ts', 'src/client/entries/remove-timestamps.ts'],
  workspace: (ctx, ui) => html`
<div class="workspace__grid" data-remove-timestamps>
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'source', hint: ui('dropHint', { size: formatBytes(ctx.site.maxFileBytes) }) })}
    ${optionsPanel(ui, html`
      ${optCheck({ opt: 'keepBlankLines', label: ui('keepBlankLines'), hint: ui('keepBlankLinesHint') })}
      ${optCheck({ opt: 'stripFormatting', label: ui('stripFormatting'), hint: ui('stripFormattingHint'), checked: true })}`)}
    ${statusRegion('status')}
  </div>
  ${outputPanel(ctx, { id: 'result' })}
</div>
${previewPanel(ctx, ui)}`
})];
