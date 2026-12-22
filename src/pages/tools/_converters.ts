/**
 * Shared build-time markup for the converter tool pages (srt-to-vtt, vtt-to-srt, …, subtitle-converter,
 * remove-timestamps). The client side lives in src/client/entries/converter.ts and reads configuration
 * from the data-* attributes rendered here:
 *
 *   [data-converter]  data-slug, data-from (comma list of expected input formats, empty = any),
 *                     data-to (fixed output format, empty = read from [data-opt=target]),
 *                     data-suggest (JSON: detected format → better-matching tool {href,name})
 *   [data-opt=<key>]  option controls (checkbox → boolean, number → number, others → string)
 *   [data-show-for]   comma list of output formats for which a control is visible
 */
import { defineToolPage, type UiText } from '../../build/tool-page';
import { attrs, html, type Raw } from '../../build/html';
import { dropzone, outputPanel, statusRegion } from '../../build/components';
import type { PageContext, PageDef } from '../../build/types';
import { TOOLS } from '../../site/routes';
import type { OutputFormat, SubtitleFormat } from '../../core';

export const INPUT_FORMATS: SubtitleFormat[] = ['srt', 'vtt', 'ass', 'ssa', 'sbv', 'ttml', 'dfxp', 'txt'];

/** Slug fragment used by the single-purpose converter pages ("ass-to-srt"). */
const SLUG_PART: Record<string, string> = { srt: 'srt', vtt: 'vtt', ass: 'ass', ssa: 'ass', sbv: 'sbv', ttml: 'ttml', dfxp: 'ttml', txt: 'txt' };

/** The best tool for converting `from` into `to`; falls back to the universal converter. */
export function suggestedTool(from: SubtitleFormat, to: OutputFormat | null): string {
  if (to) {
    const slug = `${SLUG_PART[from]}-to-${SLUG_PART[to] ?? to}`;
    if (TOOLS.some(tool => tool.slug === slug)) return slug;
  }
  return 'subtitle-converter';
}

function suggestions(ctx: PageContext, slug: string, from: SubtitleFormat[], to: OutputFormat | null): Record<string, { href: string; name: string }> {
  const out: Record<string, { href: string; name: string }> = {};
  if (!from.length) return out;
  for (const format of INPUT_FORMATS) {
    if (from.includes(format)) continue;
    const target = suggestedTool(format, to);
    if (target === slug) continue;
    out[format] = { href: ctx.link('tool:' + target), name: ctx.t(`tool.${target}.name`) };
  }
  return out;
}

/* ---------- option controls (same classes as components.ts, plus data-opt hooks) ---------- */

interface BaseOpt { opt: string; label: string; hint?: string; showFor?: string }
const optId = (opt: string) => `opt-${opt}`;
const describedBy = (o: BaseOpt) => (o.hint ? `${optId(o.opt)}-hint` : undefined);
const hintEl = (o: BaseOpt) => (o.hint ? html`<p class="field__hint" id="${optId(o.opt)}-hint">${o.hint}</p>` : '');

export function optCheck(o: BaseOpt & { checked?: boolean }): Raw {
  const id = optId(o.opt);
  return html`<div class="check"${attrs({ 'data-show-for': o.showFor })}>
  <input type="checkbox" id="${id}" data-opt="${o.opt}"${attrs({ checked: o.checked ?? false, 'aria-describedby': describedBy(o) })}>
  <label for="${id}">${o.label}</label>
  ${hintEl(o)}
</div>`;
}

export function optSelect(o: BaseOpt & { options: { value: string; label: string }[]; value?: string; persist?: boolean }): Raw {
  const id = optId(o.opt);
  return html`<div class="field"${attrs({ 'data-show-for': o.showFor })}>
  <label class="field__label" for="${id}">${o.label}</label>
  <select class="select" id="${id}" data-opt="${o.opt}"${attrs({ 'aria-describedby': describedBy(o), 'data-persist': o.persist === false ? 'false' : undefined })}>${o.options.map(op => html`<option value="${op.value}"${attrs({ selected: op.value === o.value })}>${op.label}</option>`)}</select>
  ${hintEl(o)}
</div>`;
}

export function optNumber(o: BaseOpt & { value: number; min: number; max: number; step?: number }): Raw {
  const id = optId(o.opt);
  return html`<div class="field"${attrs({ 'data-show-for': o.showFor })}>
  <label class="field__label" for="${id}">${o.label}</label>
  <input class="input" type="number" inputmode="numeric" id="${id}" data-opt="${o.opt}"${attrs({ value: o.value, min: o.min, max: o.max, step: o.step ?? 1, 'aria-describedby': describedBy(o) })}>
  ${hintEl(o)}
</div>`;
}

export function optText(o: BaseOpt & { value: string; maxlength?: number }): Raw {
  const id = optId(o.opt);
  return html`<div class="field"${attrs({ 'data-show-for': o.showFor })}>
  <label class="field__label" for="${id}">${o.label}</label>
  <input class="input" type="text" id="${id}" data-opt="${o.opt}" spellcheck="false" autocomplete="off"${attrs({ value: o.value, maxlength: o.maxlength ?? 80, 'aria-describedby': describedBy(o) })}>
  ${hintEl(o)}
</div>`;
}

export function optColor(o: BaseOpt & { value: string }): Raw {
  const id = optId(o.opt);
  return html`<div class="field"${attrs({ 'data-show-for': o.showFor })}>
  <label class="field__label" for="${id}">${o.label}</label>
  <span class="converter-color"><input class="converter-color__input" type="color" id="${id}" data-opt="${o.opt}"${attrs({ value: o.value, 'aria-describedby': describedBy(o) })}><output class="converter-color__value" for="${id}" data-color-value>${o.value.toUpperCase()}</output></span>
  ${hintEl(o)}
</div>`;
}

/** LF / CRLF select (keys: lineEnding, lineEndingLf, lineEndingCrlf, lineEndingHint). */
export function lineEndingOpt(ui: UiText, showFor?: string): Raw {
  return optSelect({
    opt: 'lineEnding', label: ui('lineEnding'), hint: ui('lineEndingHint'), showFor, value: 'lf',
    options: [{ value: 'lf', label: ui('lineEndingLf') }, { value: 'crlf', label: ui('lineEndingCrlf') }]
  });
}

export function optionsPanel(ui: UiText, controls: Raw): Raw {
  return html`<fieldset class="fieldset" data-options>
  <legend>${ui('options')}</legend>
  <div class="controls">${controls}</div>
</fieldset>`;
}

/** Before/after excerpt panel (keys: previewTitle, previewNote). Client: tools/converter/preview.ts */
export function previewPanel(ctx: PageContext, ui: UiText): Raw {
  const { t } = ctx;
  return html`<section class="panel converter-preview" data-preview hidden aria-labelledby="preview-title">
  <h2 class="panel__title" id="preview-title">${ui('previewTitle')}</h2>
  <p class="field__hint">${ui('previewNote')}</p>
  <div class="before-after">
    <figure class="code-sample"><figcaption>${t('output.before')}</figcaption><pre tabindex="0" data-preview-before data-user-content aria-label="${t('output.before')}"></pre></figure>
    <figure class="code-sample"><figcaption>${t('output.after')}</figcaption><pre tabindex="0" data-preview-after data-user-content aria-label="${t('output.after')}"></pre></figure>
  </div>
</section>`;
}

/* ---------- converter page ---------- */

export interface ConverterConfig {
  slug: string;
  /** Expected input formats ([] = any, auto-detected). */
  from: SubtitleFormat[];
  /** Fixed output format, or null when chosen with a [data-opt=target] select. */
  to: OutputFormat | null;
  /** Option controls (rendered inside the Options fieldset). */
  options?: (ctx: PageContext, ui: UiText) => Raw;
  /** "Continue with" tool slugs. */
  next?: string[];
  /** Extra workspace content after the preview (e.g. capability matrix). */
  after?: (ctx: PageContext, ui: UiText) => Raw;
}

export function converterPage(c: ConverterConfig): PageDef {
  return defineToolPage({
    slug: c.slug,
    entries: ['converter'],
    sources: ['src/pages/tools/_converters.ts', `src/pages/tools/${c.slug}.ts`, 'src/client/entries/converter.ts'],
    workspace: (ctx, ui) => html`
<div class="workspace__grid" data-converter${attrs({
      'data-slug': c.slug,
      'data-from': c.from.join(','),
      'data-to': c.to ?? '',
      'data-suggest': JSON.stringify(suggestions(ctx, c.slug, c.from, c.to))
    })}>
  <div class="workspace__options">
    ${dropzone(ctx, { id: 'source' })}
    <div class="converter-format" data-format-notice aria-live="polite"></div>
    ${c.options ? optionsPanel(ui, c.options(ctx, ui)) : ''}
    ${statusRegion('status')}
  </div>
  ${outputPanel(ctx, { id: 'result', next: c.next })}
</div>
${previewPanel(ctx, ui)}
${c.after ? c.after(ctx, ui) : ''}`
  });
}
