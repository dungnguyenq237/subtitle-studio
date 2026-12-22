/** Build-time markup helpers shared by the language tools (bilingual subtitles, translation workflow). */
import { html, attrs, type Raw } from '../../build/html';

/** Radio group styled as a segmented control, wrapped in a fieldset with a legend. */
export function segmented(o: { name: string; legend: string; options: { value: string; label: string; checked?: boolean }[]; hint?: string }): Raw {
  return html`<fieldset class="lang-fieldset"${attrs({ 'aria-describedby': o.hint ? `${o.name}-hint` : undefined })}>
  <legend class="field__label">${o.legend}</legend>
  <div class="segmented">${o.options.map(op => html`<input type="radio" name="${o.name}" id="${o.name}-${op.value}" value="${op.value}"${attrs({ checked: op.checked ?? false })}><label for="${o.name}-${op.value}">${op.label}</label>`)}</div>
  ${o.hint ? html`<p class="field__hint" id="${o.name}-hint">${o.hint}</p>` : ''}
</fieldset>`;
}

/** Labelled numeric input. */
export function numberField(o: { id: string; label: string; value: number; min: number; max: number; step: number; hint?: string; suffix?: string }): Raw {
  return html`<div class="field">
  <label class="field__label" for="${o.id}">${o.label}</label>
  <span class="lang-suffix"><input class="input lang-number" type="number" inputmode="numeric" id="${o.id}" value="${o.value}" min="${o.min}" max="${o.max}" step="${o.step}"${attrs({ 'aria-describedby': o.hint ? `${o.id}-hint` : undefined })}>${o.suffix ? html`<span aria-hidden="true">${o.suffix}</span>` : ''}</span>
  ${o.hint ? html`<p class="field__hint" id="${o.id}-hint">${o.hint}</p>` : ''}
</div>`;
}

/** Labelled colour picker. */
export function colorField(o: { id: string; label: string; value: string }): Raw {
  return html`<div class="lang-color">
  <input type="color" id="${o.id}" value="${o.value}">
  <label for="${o.id}">${o.label}</label>
</div>`;
}

/** Numbered panel heading used to structure multi-step workspaces. */
export function stepHeading(id: string, step: number, title: string): Raw {
  return html`<h2 class="lang-step" id="${id}"><span class="lang-step__num" aria-hidden="true">${step}</span><span>${title}</span></h2>`;
}
