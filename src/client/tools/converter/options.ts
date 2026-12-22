/**
 * Generic option controls rendered by src/pages/tools/_converters.ts: every [data-opt] element is an option.
 * Values are remembered per tool with getPref/setPref (non-sensitive settings only, never file content).
 */
import { $$ } from '../../lib/dom';
import { getPref, setPref } from '../../lib/storage';

export type OptValue = string | number | boolean;
export type Options = Record<string, OptValue>;
type Control = HTMLInputElement | HTMLSelectElement;

const HEX = /^#[0-9a-f]{6}$/i;

export function controls(root: ParentNode): Control[] {
  return $$<Control>('[data-opt]', root);
}

function clampNumber(input: HTMLInputElement): number {
  const fallback = Number(input.defaultValue) || 0;
  let value = input.valueAsNumber;
  if (!Number.isFinite(value)) value = fallback;
  const min = input.min === '' ? -Infinity : Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  const clamped = Math.min(max, Math.max(min, Math.round(value)));
  input.setAttribute('aria-invalid', String(clamped !== input.valueAsNumber));
  return clamped;
}

export function readOptions(root: ParentNode): Options {
  const out: Options = {};
  for (const control of controls(root)) {
    const key = control.dataset.opt!;
    if (control instanceof HTMLInputElement && control.type === 'checkbox') out[key] = control.checked;
    else if (control instanceof HTMLInputElement && control.type === 'number') out[key] = clampNumber(control);
    else out[key] = control.value;
  }
  return out;
}

/** Restore remembered values (validated against the current markup). */
export function restoreOptions(root: ParentNode, prefKey: string): void {
  const saved = getPref<Options>(prefKey, {});
  if (!saved || typeof saved !== 'object') return;
  for (const control of controls(root)) {
    const key = control.dataset.opt!;
    if (control.dataset.persist === 'false' || !(key in saved)) continue;
    const value = saved[key];
    if (control instanceof HTMLInputElement && control.type === 'checkbox') {
      if (typeof value === 'boolean') control.checked = value;
    } else if (control instanceof HTMLInputElement && control.type === 'number') {
      if (typeof value === 'number' && Number.isFinite(value)) control.value = String(value);
    } else if (control instanceof HTMLInputElement && control.type === 'color') {
      if (typeof value === 'string' && HEX.test(value)) control.value = value.toLowerCase();
    } else if (control instanceof HTMLSelectElement) {
      if (typeof value === 'string' && Array.from(control.options).some(o => o.value === value)) control.value = value;
    } else if (typeof value === 'string') {
      control.value = value.slice(0, Number(control.maxLength) > 0 ? control.maxLength : 200);
    }
  }
}

export function saveOptions(root: ParentNode, prefKey: string): void {
  const values = readOptions(root);
  for (const control of controls(root)) if (control.dataset.persist === 'false') delete values[control.dataset.opt!];
  setPref(prefKey, values);
}

/** Show controls whose data-show-for lists the current output format. */
export function applyVisibility(root: ParentNode, target: string): void {
  for (const node of $$<HTMLElement>('[data-show-for]', root)) node.hidden = !node.dataset.showFor!.split(',').includes(target);
}

/** Keep the visible hex value next to colour inputs in sync (text, not colour-only). */
export function syncColorValues(root: ParentNode): void {
  for (const input of $$<HTMLInputElement>('input[type=color][data-opt]', root)) {
    const output = input.parentElement?.querySelector<HTMLOutputElement>('[data-color-value]');
    if (output) output.textContent = input.value.toUpperCase();
  }
}
