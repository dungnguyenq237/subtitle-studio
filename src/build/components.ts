/**
 * Build-time UI kit. Markup contracts here are bound by client modules in src/client/lib/*.
 * Keep data-* hooks stable: client code depends on them.
 */
import { marked } from 'marked';
import { html, raw, attrs, type Raw } from './html';
import { icon } from './icons';
import { formatBytes } from './i18n';
import type { Crumb, PageContext } from './types';
import { toolBySlug } from '../site/routes';

/** Inline markdown (bold, italic, code, links) for trusted authored content. */
export function inline(md: string): Raw {
  return raw(marked.parseInline(md, { async: false }) as string);
}
/** Block markdown for trusted authored content. */
export function markdown(md: string): Raw {
  return raw(marked.parse(md, { async: false }) as string);
}

export interface DropzoneOptions {
  id: string;
  multiple?: boolean;
  /** Show "Load sample" (client must provide a sample). Default true. */
  sample?: boolean;
  /** Show "Paste text". Default true. */
  paste?: boolean;
  accept?: string;
  /** Override title/hint text. */
  title?: string;
  hint?: string;
  /** Compact variant for secondary inputs (e.g. second track). */
  compact?: boolean;
  /** Accessible name for the whole region. */
  label?: string;
}

export const SUBTITLE_ACCEPT = '.srt,.vtt,.webvtt,.ass,.ssa,.sbv,.sub,.ttml,.dfxp,.xml,.txt,text/plain,text/vtt,application/ttml+xml';

/**
 * File drop area: drag-and-drop, keyboard-accessible "Choose file", paste and sample.
 * Client: bindDropzone(document.getElementById(id), {...}) from src/client/lib/dropzone.ts
 */
export function dropzone(ctx: PageContext, o: DropzoneOptions): Raw {
  const { t } = ctx;
  const title = o.title ?? (o.multiple ? t('drop.title') : t('drop.titleSingle'));
  const hint = o.hint ?? t('drop.hint', { size: formatBytes(ctx.site.maxFileBytes) });
  return html`<div class="dropzone${o.compact ? ' dropzone--compact' : ''}" id="${o.id}" data-dropzone role="group" aria-label="${o.label ?? title}"${attrs({ 'data-multiple': o.multiple ?? false, 'data-max-bytes': ctx.site.maxFileBytes })}>
  <input type="file" class="visually-hidden" id="${o.id}-input" tabindex="-1" accept="${o.accept ?? SUBTITLE_ACCEPT}"${attrs({ multiple: o.multiple ?? false })} aria-hidden="true">
  <div class="dropzone__body">
    <span class="dropzone__icon">${icon('file-up', { size: 28 })}</span>
    <p class="dropzone__title"${o.title ? '' : attrs({ 'data-i18n': o.multiple ? 'drop.title' : 'drop.titleSingle' })}>${title}</p>
    <p class="dropzone__hint">${hint}</p>
    <div class="dropzone__actions">
      <button type="button" class="btn btn--primary" data-action="choose">${icon('folder-open')}<span data-i18n="${o.multiple ? 'drop.chooseMany' : 'drop.choose'}">${o.multiple ? t('drop.chooseMany') : t('drop.choose')}</span></button>
      ${o.paste === false ? '' : html`<button type="button" class="btn" data-action="paste" aria-expanded="false" aria-controls="${o.id}-paste">${icon('type')}<span data-i18n="drop.paste">${t('drop.paste')}</span></button>`}
      ${o.sample === false ? '' : html`<button type="button" class="btn btn--ghost" data-action="sample">${icon('sparkles')}<span data-i18n="drop.sample">${t('drop.sample')}</span></button>`}
    </div>
  </div>
  ${o.paste === false ? '' : html`<div class="dropzone__paste" id="${o.id}-paste" hidden>
    <label class="field__label" for="${o.id}-text">${t('drop.pasteLabel')}</label>
    <textarea class="input input--code" id="${o.id}-text" rows="8" spellcheck="false" autocomplete="off" placeholder="${t('drop.pastePlaceholder')}" data-user-content></textarea>
    <div class="cluster"><button type="button" class="btn btn--primary btn--sm" data-action="use-paste">${t('drop.usePaste')}</button><button type="button" class="btn btn--ghost btn--sm" data-action="cancel-paste">${t('drop.cancel')}</button></div>
  </div>`}
  <ul class="dropzone__files" data-files aria-live="polite"></ul>
  <p class="dropzone__overlay" aria-hidden="true">${t('drop.active')}</p>
</div>`;
}

export interface OutputOptions {
  id: string;
  title?: string;
  /** Hide the code preview (e.g. batch tools render their own list). */
  noPreview?: boolean;
  /** Offer cross-tool "Continue with" links (tool slugs). */
  next?: string[];
}

/**
 * Result panel with preview, loss warnings, download/copy/reset and "continue with".
 * Client: createOutput(document.getElementById(id)) from src/client/lib/output.ts
 */
export function outputPanel(ctx: PageContext, o: OutputOptions): Raw {
  const { t } = ctx;
  return html`<section class="output" id="${o.id}" data-output aria-labelledby="${o.id}-title" data-state="empty">
  <div class="output__head">
    <h2 class="output__title" id="${o.id}-title">${o.title ?? t('output.title')}</h2>
    <div class="output__meta" data-output-meta></div>
  </div>
  <div class="output__warnings" data-output-warnings></div>
  ${o.noPreview ? '' : html`<pre class="output__code" data-output-text tabindex="0" data-user-content aria-label="${o.title ?? t('output.title')}"><span class="output__placeholder">${t('output.empty')}</span></pre>`}
  <div class="output__actions">
    <button type="button" class="btn btn--primary" data-action="download" disabled>${icon('download')}<span data-download-label data-i18n="action.download">${t('action.download')}</span></button>
    <button type="button" class="btn" data-action="copy" disabled>${icon('copy')}<span data-i18n="action.copy">${t('action.copy')}</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset">${icon('rotate-ccw')}<span data-i18n="action.reset">${t('action.reset')}</span></button>
  </div>
  ${o.next?.length ? html`<div class="output__next" data-output-next hidden>
    <span class="output__next-label" data-i18n="action.continueWith">${t('action.continueWith')}</span>
    ${o.next.map(slug => html`<a class="chip" href="${ctx.link('tool:' + slug)}" data-handoff>${icon(toolBySlug(slug).icon, { size: 16 })}<span data-i18n="tool.${slug}.name">${t(`tool.${slug}.name`)}</span></a>`)}
  </div>` : ''}
</section>`;
}

/** Polite live status line. Client: setStatus(el, kind, text) */
export function statusRegion(id: string): Raw {
  return html`<p class="status" id="${id}" role="status" aria-live="polite" data-status></p>`;
}

export function field(o: { id: string; label: string; hint?: string; control: Raw; className?: string }): Raw {
  return html`<div class="field${o.className ? ' ' + o.className : ''}">
  <label class="field__label" for="${o.id}">${o.label}</label>
  ${o.control}
  ${o.hint ? html`<p class="field__hint" id="${o.id}-hint">${o.hint}</p>` : ''}
</div>`;
}

export function selectControl(o: { id: string; options: { value: string; label: string; selected?: boolean }[]; hintId?: boolean; name?: string }): Raw {
  return html`<select class="select" id="${o.id}"${attrs({ name: o.name, 'aria-describedby': o.hintId ? `${o.id}-hint` : undefined })}>${o.options.map(op => html`<option value="${op.value}"${attrs({ selected: op.selected ?? false })}>${op.label}</option>`)}</select>`;
}

export function checkbox(o: { id: string; label: string; checked?: boolean; hint?: string }): Raw {
  return html`<div class="check">
  <input type="checkbox" id="${o.id}"${attrs({ checked: o.checked ?? false, 'aria-describedby': o.hint ? `${o.id}-hint` : undefined })}>
  <label for="${o.id}">${o.label}</label>
  ${o.hint ? html`<p class="field__hint" id="${o.id}-hint">${o.hint}</p>` : ''}
</div>`;
}

export function breadcrumbs(ctx: PageContext, crumbs: Crumb[]): Raw {
  return html`<nav class="breadcrumbs" aria-label="${ctx.t('breadcrumb.label')}"><ol>${crumbs.map((c, i) => i === crumbs.length - 1
    ? html`<li><span aria-current="page">${c.name}</span></li>`
    : html`<li><a href="${c.href}">${c.name}</a>${icon('chevron-right', { size: 14 })}</li>`)}</ol></nav>`;
}

export function faqList(items: { q: string; a: string }[]): Raw {
  return html`<div class="faq">${items.map(item => html`<details class="faq__item"><summary>${item.q}${icon('chevron-down', { size: 18, className: 'faq__chev' })}</summary><div class="faq__answer">${inline(item.a)}</div></details>`)}</div>`;
}

export function toolCard(ctx: PageContext, slug: string, options: { compact?: boolean } = {}): Raw {
  const tool = toolBySlug(slug);
  return html`<a class="tool-card${options.compact ? ' tool-card--compact' : ''}" href="${ctx.link('tool:' + slug)}" data-tool-card="${slug}">
  <span class="tool-card__icon">${icon(tool.icon)}</span>
  <span class="tool-card__body"><span class="tool-card__name" data-i18n="tool.${slug}.name">${ctx.t(`tool.${slug}.name`)}</span>${options.compact ? '' : html`<span class="tool-card__summary" data-i18n="tool.${slug}.summary">${ctx.t(`tool.${slug}.summary`)}</span>`}</span>
</a>`;
}

/** Shield + short privacy statement. */
export function privacyNote(ctx: PageContext): Raw {
  return html`<p class="privacy-note">${icon('shield-check', { size: 18 })}<span data-i18n="privacy.local">${ctx.t('privacy.local')}</span> <a href="${ctx.link('privacy')}" data-i18n="privacy.learn">${ctx.t('privacy.learn')}</a></p>`;
}

/** Code sample block for authored (non-user) examples. */
export function codeBlock(code: string, label?: string): Raw {
  return html`<figure class="code-sample">${label ? html`<figcaption>${label}</figcaption>` : ''}<pre tabindex="0"><code>${code}</code></pre></figure>`;
}

export { icon, html, raw, attrs };
