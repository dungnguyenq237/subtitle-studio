/** Build-time helpers shared by the repair & analysis tool pages (subtitle-repair, quality, encoding, batch). */
import { attrs, field, html, icon } from '../../build/components';
import type { Raw } from '../../build/html';

export function numberField(o: { id: string; label: string; value: number; min?: number; max?: number; step?: number; hint?: string }): Raw {
  return field({
    id: o.id, label: o.label, hint: o.hint,
    control: html`<input type="number" class="input" id="${o.id}" inputmode="decimal" value="${o.value}"${attrs({ min: o.min, max: o.max, step: o.step ?? 1, 'aria-describedby': o.hint ? `${o.id}-hint` : undefined })}>`
  });
}

/** Static notice (same markup as the client renderNotice()). Text is trusted authored content. */
export function staticNotice(kind: 'info' | 'warning' | 'success', text: string, title?: string): Raw {
  return html`<div class="notice notice--${kind}">${icon(kind === 'success' ? 'circle-check' : kind === 'info' ? 'info' : 'triangle-alert', { size: 18 })}<div>${title ? html`<p class="notice__title">${title}</p>` : ''}<p>${text}</p></div></div>`;
}
