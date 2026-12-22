import { track } from './analytics';
import { pageData } from './i18n';

/** Trigger a local download. Object URLs are revoked after use. */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  const ext = /\.([a-z0-9]+)$/i.exec(filename)?.[1]?.toLowerCase();
  track('output_downloaded', { tool: pageData().pageId.replace(/^tool:/, ''), to: ext });
}

export function downloadText(filename: string, text: string, mime = 'text/plain', options: { bom?: boolean } = {}): void {
  const parts: BlobPart[] = options.bom ? ['\uFEFF', text] : [text];
  downloadBlob(filename, new Blob(parts, { type: `${mime};charset=utf-8` }));
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without async clipboard permission.
    try {
      const area = document.createElement('textarea');
      area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.append(area); area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch { return false; }
  }
}
