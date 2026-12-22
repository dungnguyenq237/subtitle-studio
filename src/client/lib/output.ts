/** Binds the build-time outputPanel() markup. */
import { el } from './dom';
import { copyText, downloadBlob, downloadText } from './download';
import { renderNotice, type Notice } from './notice';
import { stashHandoff } from './handoff';
import { setStatus } from './status';
import { pageData, t } from './i18n';
import { track } from './analytics';

export interface OutputResult {
  text: string;
  filename: string;
  mime?: string;
  /** Short badges, e.g. ["42 cues", "WebVTT"] */
  meta?: string[];
  notices?: (Notice | null)[];
  /** Alternate preview text (default: text). Long previews are truncated for performance. */
  preview?: string;
  /** Prepend a UTF-8 BOM in the downloaded file. */
  bom?: boolean;
  /** Custom download (e.g. ZIP). When set, `text` is used only for copy/preview. */
  download?: () => Blob | Promise<Blob>;
  /** Allow "Continue with" handoff (default true for subtitle outputs). */
  handoff?: boolean;
}

export interface OutputHandle {
  show(result: OutputResult): void;
  clear(): void;
  root: HTMLElement;
  current(): OutputResult | null;
}

const PREVIEW_LIMIT = 200_000;

export function createOutput(root: HTMLElement, options: { onReset?: () => void; status?: HTMLElement | null } = {}): OutputHandle {
  const meta = root.querySelector<HTMLElement>('[data-output-meta]')!;
  const warnings = root.querySelector<HTMLElement>('[data-output-warnings]')!;
  const code = root.querySelector<HTMLElement>('[data-output-text]');
  const download = root.querySelector<HTMLButtonElement>('[data-action=download]')!;
  const downloadLabel = root.querySelector<HTMLElement>('[data-download-label]');
  const copy = root.querySelector<HTMLButtonElement>('[data-action=copy]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-action=reset]')!;
  const next = root.querySelector<HTMLElement>('[data-output-next]');
  const placeholder = code?.firstElementChild?.cloneNode(true) ?? null;
  let current: OutputResult | null = null;

  function show(result: OutputResult) {
    current = result;
    root.dataset.state = 'ready';
    meta.replaceChildren(...(result.meta ?? []).map(m => el('span', { className: 'badge', text: m })));
    warnings.replaceChildren(...(result.notices ?? []).filter((n): n is Notice => Boolean(n)).map(renderNotice));
    if (code) {
      const preview = result.preview ?? result.text;
      code.textContent = preview.length > PREVIEW_LIMIT ? preview.slice(0, PREVIEW_LIMIT) + '\n…' : preview;
    }
    download.disabled = false;
    copy.disabled = !result.text;
    download.setAttribute('aria-label', t('action.downloadFile', { filename: result.filename }));
    if (downloadLabel) downloadLabel.textContent = t('action.download');
    if (next) next.hidden = result.handoff === false;
  }

  function clear() {
    current = null;
    root.dataset.state = 'empty';
    meta.replaceChildren();
    warnings.replaceChildren();
    if (code) code.replaceChildren(...(placeholder ? [placeholder.cloneNode(true)] : []));
    download.disabled = true;
    copy.disabled = true;
    download.removeAttribute('aria-label');
    if (next) next.hidden = true;
  }

  download.addEventListener('click', async () => {
    if (!current) return;
    if (current.download) downloadBlob(current.filename, await current.download());
    else downloadText(current.filename, current.text, current.mime ?? 'text/plain', { bom: current.bom });
    setStatus(options.status ?? null, 'success', t('status.downloaded', { filename: current.filename }));
  });
  copy.addEventListener('click', async () => {
    if (!current) return;
    const ok = await copyText(current.text);
    setStatus(options.status ?? null, ok ? 'success' : 'error', ok ? t('status.copied') : t('status.copyFailed'));
  });
  reset.addEventListener('click', () => { clear(); options.onReset?.(); });
  next?.querySelectorAll<HTMLAnchorElement>('a[data-handoff]').forEach(link => link.addEventListener('click', () => {
    if (current?.text) stashHandoff(current.filename, current.text, pageData().pageId);
    track('related_tool_opened', { tool: pageData().pageId.replace(/^tool:/, '') });
  }));

  return { show, clear, root, current: () => current };
}
