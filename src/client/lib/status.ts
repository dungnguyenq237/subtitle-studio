import { svgIcon } from './dom';

export type StatusKind = 'info' | 'success' | 'error' | 'warning' | 'loading';

/** Update a [data-status] live region. Icons accompany colour so state is never colour-only. */
export function setStatus(el: HTMLElement | null, kind: StatusKind, text: string): void {
  if (!el) return;
  el.dataset.kind = kind;
  el.replaceChildren();
  if (!text) return;
  const iconName = kind === 'success' ? 'check' : kind === 'error' || kind === 'warning' ? 'alert' : kind === 'loading' ? 'loader' : 'info';
  el.append(svgIcon(iconName, 16, 'icon status__icon'), document.createTextNode(text));
  if (kind === 'error') el.setAttribute('role', 'alert'); else el.setAttribute('role', 'status');
}
export const clearStatus = (el: HTMLElement | null): void => setStatus(el, 'info', '');

let toastRegion: HTMLElement | undefined;
/** Transient confirmation (copy, link copied). Also announced via aria-live. */
export function toast(text: string, action?: { label: string; onClick: () => void }): void {
  if (!toastRegion) {
    toastRegion = document.createElement('div');
    toastRegion.className = 'toast-region';
    toastRegion.setAttribute('aria-live', 'polite');
    document.body.append(toastRegion);
  }
  const node = document.createElement('div');
  node.className = 'toast';
  node.append(document.createTextNode(text));
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn--sm'; btn.textContent = action.label;
    btn.addEventListener('click', () => { action.onClick(); node.remove(); });
    node.append(btn);
  }
  toastRegion.append(node);
  setTimeout(() => node.remove(), action ? 10000 : 3500);
}
