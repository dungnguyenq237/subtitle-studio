/**
 * Binds the build-time dropzone() markup: drag-and-drop, keyboard file picker, paste, sample, handoff.
 * Decodes bytes with the shared engine (encoding detection) and reports LoadedInput objects.
 */
import { decodeBytes, detectFormat, type SubtitleFormat } from '../../core';
import { el, svgIcon } from './dom';
import { formatBytes, formatLabel, t } from './i18n';
import { takeHandoff } from './handoff';
import { track } from './analytics';

export interface LoadedInput {
  name: string;
  text: string;
  /** Raw bytes for file inputs (enables manual re-decoding). */
  bytes?: Uint8Array;
  encoding: string;
  format: SubtitleFormat | null;
  size: number;
  source: 'file' | 'paste' | 'sample' | 'handoff';
}

export interface DropzoneOptions {
  onLoad(inputs: LoadedInput[]): void | Promise<void>;
  /** Called by "Load sample". */
  sample?: () => { name: string; text: string } | { name: string; text: string }[];
  onClear?(): void;
  /** Auto-load a subtitle handed over from another tool (default true for single-file zones). */
  acceptHandoff?: boolean;
  /** Called with a localized message when a file is rejected. */
  onError?(message: string): void;
}

export interface DropzoneHandle {
  clear(): void;
  /** Show these inputs as loaded (e.g. after programmatic load). */
  showLoaded(inputs: LoadedInput[], meta?: (input: LoadedInput) => string): void;
  root: HTMLElement;
}

export function textInput(name: string, text: string, source: LoadedInput['source'] = 'paste'): LoadedInput {
  return { name, text, encoding: 'utf-8', format: detectFormat(text, name).format, size: new TextEncoder().encode(text).length, source };
}

export async function readFileInput(file: File, maxBytes: number): Promise<LoadedInput> {
  if (file.size > maxBytes) throw new Error(t('error.tooLarge', { name: file.name, size: formatBytes(maxBytes) }));
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(await file.arrayBuffer()); } catch { throw new Error(t('error.unreadable', { name: file.name })); }
  const decoded = decodeBytes(bytes, 'auto');
  return { name: file.name, text: decoded.text, bytes, encoding: decoded.encoding, format: detectFormat(decoded.text, file.name).format, size: file.size, source: 'file' };
}

export function bindDropzone(root: HTMLElement, options: DropzoneOptions): DropzoneHandle {
  const input = root.querySelector<HTMLInputElement>('input[type=file]')!;
  const list = root.querySelector<HTMLUListElement>('[data-files]')!;
  const pastePanel = root.querySelector<HTMLElement>('.dropzone__paste');
  const pasteArea = pastePanel?.querySelector<HTMLTextAreaElement>('textarea');
  const pasteToggle = root.querySelector<HTMLButtonElement>('[data-action=paste]');
  const multiple = root.dataset.multiple !== undefined;
  const maxBytes = Number(root.dataset.maxBytes) || 10 * 1024 * 1024;
  const report = (message: string) => options.onError?.(message);

  const defaultMeta = (i: LoadedInput) => [formatLabel(i.format), formatBytes(i.size), i.encoding !== 'utf-8' ? i.encoding : ''].filter(Boolean).join(' · ');

  function showLoaded(inputs: LoadedInput[], meta = defaultMeta) {
    list.replaceChildren(...inputs.map(item => el('li', { className: 'dropzone__file' },
      svgIcon('file', 16),
      el('span', { className: 'dropzone__file-name', text: item.name, title: item.name, 'data-user-content': '' }),
      el('span', { className: 'dropzone__file-meta', text: meta(item) }),
      multiple ? null : el('button', {
        type: 'button', className: 'icon-btn', 'aria-label': t('drop.remove', { name: item.name }),
        on: { click: () => clear(true) }
      }, svgIcon('x', 16))
    )));
    root.dataset.state = inputs.length ? 'loaded' : 'empty';
  }

  function clear(notify = false) {
    list.replaceChildren();
    root.dataset.state = 'empty';
    input.value = '';
    if (pasteArea) pasteArea.value = '';
    if (notify) options.onClear?.();
  }

  async function deliver(inputs: LoadedInput[]) {
    if (!inputs.length) return;
    if (!multiple) showLoaded(inputs.slice(0, 1));
    await options.onLoad(multiple ? inputs : inputs.slice(0, 1));
  }

  async function handleFiles(files: FileList | File[]) {
    const loaded: LoadedInput[] = [];
    for (const file of Array.from(files).slice(0, multiple ? 500 : 1)) {
      try { loaded.push(await readFileInput(file, maxBytes)); } catch (error) { report((error as Error).message); }
    }
    await deliver(loaded);
  }

  root.querySelector('[data-action=choose]')?.addEventListener('click', () => input.click());
  input.addEventListener('change', () => { if (input.files?.length) void handleFiles(input.files); input.value = ''; });

  let depth = 0;
  root.addEventListener('dragenter', e => { e.preventDefault(); depth++; root.dataset.drag = 'true'; });
  root.addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
  root.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) delete root.dataset.drag; });
  root.addEventListener('drop', e => {
    e.preventDefault(); depth = 0; delete root.dataset.drag;
    if (e.dataTransfer?.files.length) void handleFiles(e.dataTransfer.files);
    else { const text = e.dataTransfer?.getData('text/plain'); if (text) void deliver([textInput(t('drop.pasted'), text)]); }
  });

  pasteToggle?.addEventListener('click', () => {
    const open = pastePanel!.hidden;
    pastePanel!.hidden = !open;
    pasteToggle.setAttribute('aria-expanded', String(open));
    if (open) pasteArea?.focus();
  });
  root.querySelector('[data-action=cancel-paste]')?.addEventListener('click', () => {
    pastePanel!.hidden = true; pasteToggle?.setAttribute('aria-expanded', 'false'); pasteToggle?.focus();
  });
  root.querySelector('[data-action=use-paste]')?.addEventListener('click', () => {
    const text = pasteArea?.value ?? '';
    if (!text.trim()) { report(t('error.empty')); pasteArea?.focus(); return; }
    pastePanel!.hidden = true; pasteToggle?.setAttribute('aria-expanded', 'false');
    void deliver([textInput(t('drop.pasted'), text, 'paste')]);
  });

  const sampleBtn = root.querySelector<HTMLButtonElement>('[data-action=sample]');
  if (sampleBtn) {
    if (!options.sample) sampleBtn.hidden = true;
    sampleBtn.addEventListener('click', () => {
      if (!options.sample) return;
      const samples = ([] as { name: string; text: string }[]).concat(options.sample());
      track('sample_loaded', { tool: document.querySelector<HTMLElement>('[data-tool]')?.dataset.tool });
      void deliver(samples.map(s => textInput(s.name, s.text, 'sample')));
    });
  }

  if (options.acceptHandoff ?? !multiple) {
    const handoff = takeHandoff();
    if (handoff) queueMicrotask(() => void deliver([{ ...textInput(handoff.name, handoff.text, 'handoff') }]));
  }

  return { clear: () => clear(false), showLoaded, root };
}
