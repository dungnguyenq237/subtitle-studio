/** Build-time markup helpers shared by the timing & structure tool pages. */
import { attrs, html, type Raw } from '../../build/html';
import { field, selectControl } from '../../build/components';
import type { UiText } from '../../build/tool-page';

/** Output formats offered by re-timing tools (format names are not translated). */
export const OUTPUT_FORMATS: { value: string; label: string }[] = [
  { value: 'srt', label: 'SRT' },
  { value: 'vtt', label: 'WebVTT' },
  { value: 'ass', label: 'ASS' },
  { value: 'sbv', label: 'SBV' },
  { value: 'ttml', label: 'TTML' }
];

/** Output format select with "same as source" first. */
export function outputFormatField(id: string, ui: UiText, keepKey = 'keepFormat'): Raw {
  return field({
    id, label: ui('outputFormat'), hint: ui('outputFormatHint'),
    control: selectControl({ id, hintId: true, options: [{ value: 'keep', label: ui(keepKey), selected: true }, ...OUTPUT_FORMATS] })
  });
}

/** Monospace text input for timestamps/offsets. */
export function timeInput(id: string, o: { placeholder?: string; value?: string; hint?: boolean; className?: string } = {}): Raw {
  return html`<input type="text" class="input input--time${o.className ? ' ' + o.className : ''}" id="${id}"${attrs({
    placeholder: o.placeholder, value: o.value, 'aria-describedby': o.hint ? `${id}-hint` : undefined
  })} autocomplete="off" spellcheck="false" inputmode="text" dir="ltr">`;
}

export function numberInput(id: string, o: { min?: number; max?: number; step?: number | string; value?: number | string; hint?: boolean } = {}): Raw {
  return html`<input type="number" class="input timing-number" id="${id}"${attrs({
    min: o.min, max: o.max, step: o.step, value: o.value, 'aria-describedby': o.hint ? `${id}-hint` : undefined
  })} inputmode="decimal">`;
}

/** Radio group in a fieldset. `segmented` renders the compact pill style. */
export function radioGroup(o: {
  name: string; legend: string; options: { value: string; label: string; checked?: boolean; hint?: string }[];
  segmented?: boolean; hint?: string; id?: string; className?: string;
}): Raw {
  const hintId = o.hint ? `${o.name}-hint` : undefined;
  const explicit = o.options.some(op => op.checked);
  const radios = o.options.map((op, i) => {
    const id = `${o.name}-${op.value}`;
    const checked = explicit ? Boolean(op.checked) : i === 0;
    return o.segmented
      ? html`<input type="radio" name="${o.name}" id="${id}" value="${op.value}"${attrs({ checked })}><label for="${id}">${op.label}</label>`
      : html`<div class="check"><input type="radio" name="${o.name}" id="${id}" value="${op.value}"${attrs({ checked, 'aria-describedby': op.hint ? `${id}-hint` : undefined })}><label for="${id}">${op.label}</label>${op.hint ? html`<p class="field__hint" id="${id}-hint">${op.hint}</p>` : ''}</div>`;
  });
  return html`<fieldset class="fieldset timing-radios${o.className ? ' ' + o.className : ''}"${attrs({ id: o.id, 'aria-describedby': hintId })}>
  <legend>${o.legend}</legend>
  ${o.segmented ? html`<div class="segmented">${radios}</div>` : html`<div class="timing-radios__list">${radios}</div>`}
  ${o.hint ? html`<p class="field__hint" id="${hintId}">${o.hint}</p>` : ''}
</fieldset>`;
}

/** Preview area below the workspace grid (filled by client code). */
export function previewSection(id: string, ui: UiText, o: { timeline?: boolean } = {}): Raw {
  return html`<section class="timing-preview panel" id="${id}" aria-labelledby="${id}-title" hidden>
  <h2 class="panel__title" id="${id}-title">${ui('previewTitle')}</h2>
  ${o.timeline === false ? '' : html`<div class="timing-preview__timeline" id="${id}-timeline"></div>`}
  <div class="timing-preview__table" id="${id}-table"></div>
</section>`;
}
