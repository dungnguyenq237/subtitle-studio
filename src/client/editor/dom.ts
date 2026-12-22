/** Editor DOM utilities: frame batching, announcements, build-time icon clones, modal dialogs. */
import { byId } from '../lib/dom';

/** Coalesce calls into one requestAnimationFrame callback. */
export function frameTask(fn: () => void): () => void {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(); });
  };
}

let liveTimer: ReturnType<typeof setTimeout> | undefined;
/** Polite screen-reader announcement (also used for action confirmations). */
export function announce(message: string): void {
  const region = document.getElementById('ed-live');
  if (!region) return;
  clearTimeout(liveTimer);
  region.textContent = '';
  // A fresh text node on the next tick makes repeated identical messages announce again.
  liveTimer = setTimeout(() => { region.textContent = message; }, 30);
}

/** Clone a Lucide icon rendered at build time into <template id="ed-icons">. */
export function icon(name: string, size = 16): SVGElement {
  const tpl = document.getElementById('ed-icons') as HTMLTemplateElement | null;
  const source = tpl?.content.querySelector(`[data-icon="${name}"]`);
  const svg = (source?.cloneNode(true) ?? document.createElementNS('http://www.w3.org/2000/svg', 'svg')) as SVGElement;
  svg.removeAttribute('data-icon');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}

/** Text fields where single-key shortcuts must not fire. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return !target.readOnly;
  if (target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(target.type);
  }
  return false;
}

/** Elements where Space/arrow keys have their own native meaning. */
export function isNativeKeyTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('button, a[href], summary, input, select, textarea, [role=slider], [contenteditable]'));
}

/**
 * Open a modal <dialog>. Native modal dialogs make the rest of the page inert (focus is trapped);
 * focus returns to the element that was focused before opening.
 */
export function openDialog(dialog: HTMLDialogElement, initialFocus?: HTMLElement | null): void {
  const opener = document.activeElement as HTMLElement | null;
  const onClose = () => {
    dialog.removeEventListener('close', onClose);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  };
  dialog.addEventListener('close', onClose);
  if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  (initialFocus ?? dialog.querySelector<HTMLElement>('[autofocus], input, select, textarea, button'))?.focus();
}

export function closeDialog(dialog: HTMLDialogElement, value = ''): void {
  if (typeof dialog.close === 'function') dialog.close(value);
  else { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); }
}

/** Confirmation dialog (#ed-confirm). Resolves true when confirmed. */
export function confirmDialog(o: { title: string; message: string; confirm: string; danger?: boolean }): Promise<boolean> {
  const dialog = byId<HTMLDialogElement>('ed-confirm');
  byId('ed-confirm-title').textContent = o.title;
  byId('ed-confirm-message').textContent = o.message;
  const ok = byId<HTMLButtonElement>('ed-confirm-ok');
  ok.textContent = o.confirm;
  ok.classList.toggle('btn--danger-solid', Boolean(o.danger));
  return new Promise(resolve => {
    const done = () => { dialog.removeEventListener('close', done); resolve(dialog.returnValue === 'ok'); };
    dialog.returnValue = '';
    dialog.addEventListener('close', done);
    openDialog(dialog, byId('ed-confirm-cancel'));
  });
}

/** Text prompt dialog (#ed-prompt). Resolves the trimmed value or null when cancelled. */
export function promptDialog(o: { title: string; label: string; value: string; confirm: string; hint?: string; required: string }): Promise<string | null> {
  const dialog = byId<HTMLDialogElement>('ed-prompt');
  const input = byId<HTMLInputElement>('ed-prompt-input');
  const error = byId('ed-prompt-error');
  byId('ed-prompt-title').textContent = o.title;
  byId('ed-prompt-label').textContent = o.label;
  byId('ed-prompt-hint').textContent = o.hint ?? '';
  byId('ed-prompt-ok').textContent = o.confirm;
  input.value = o.value;
  input.removeAttribute('aria-invalid');
  error.textContent = '';
  const form = dialog.querySelector('form')!;
  return new Promise(resolve => {
    const onSubmit = (e: SubmitEvent) => {
      const submitter = e.submitter as HTMLButtonElement | null;
      if (submitter?.value === 'cancel') return;
      if (!input.value.trim()) {
        e.preventDefault();
        input.setAttribute('aria-invalid', 'true');
        error.textContent = o.required;
        input.focus();
      }
    };
    const done = () => {
      dialog.removeEventListener('close', done);
      form.removeEventListener('submit', onSubmit);
      resolve(dialog.returnValue === 'ok' ? input.value.trim().slice(0, 200) : null);
    };
    dialog.returnValue = '';
    form.addEventListener('submit', onSubmit);
    dialog.addEventListener('close', done);
    openDialog(dialog, input);
    input.select();
  });
}
