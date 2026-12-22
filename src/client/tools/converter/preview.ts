/** Before/after excerpt panel rendered by previewPanel() in src/pages/tools/_converters.ts. */
import type { OutputFormat, SubtitleFormat } from '../../../core';

const MAX_LINES = 18;

/** Where the interesting part of a file starts (skip long ASS headers / TTML heads). */
function startPattern(format: SubtitleFormat | OutputFormat | null | undefined): RegExp | undefined {
  if (format === 'ass' || format === 'ssa') return /^\[Events\]/m;
  if (format === 'ttml' || format === 'dfxp') return /<body[\s>]/;
  return undefined;
}

export function excerpt(text: string, format?: SubtitleFormat | OutputFormat | null, maxLines = MAX_LINES): string {
  let s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const start = startPattern(format);
  if (start) {
    const m = start.exec(s);
    if (m) s = s.slice(m.index);
  }
  const lines = s.split('\n');
  return lines.length > maxLines ? lines.slice(0, maxLines).join('\n') + '\n…' : s;
}

export interface PreviewHandle {
  show(before: string, after: string): void;
  hide(): void;
}

export function bindPreview(root: HTMLElement | null): PreviewHandle {
  const before = root?.querySelector<HTMLElement>('[data-preview-before]');
  const after = root?.querySelector<HTMLElement>('[data-preview-after]');
  return {
    show(b, a) {
      if (!root || !before || !after) return;
      before.textContent = b;
      after.textContent = a;
      root.hidden = false;
    },
    hide() {
      if (!root || !before || !after) return;
      root.hidden = true;
      before.textContent = '';
      after.textContent = '';
    }
  };
}
