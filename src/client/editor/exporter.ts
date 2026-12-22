/**
 * Export: serialize the current cues to the chosen format. When the target cannot represent something
 * (styling, positioning, voices…), the loss report is shown first and the user confirms the download.
 */
import { analyzeLoss, extensionFor, mimeFor, replaceExtension, safeFilename, serializeSubtitle, type OutputFormat, type SubtitleDocument } from '../../core';
import { byId } from '../lib/dom';
import { downloadText } from '../lib/download';
import { formatLabel, t, ui } from '../lib/i18n';
import { lossNotice, renderNotice } from '../lib/notice';
import { getPref, setPref } from '../lib/storage';
import type { Ctx } from './context';
import { announce, openDialog } from './dom';
import { EXPORT_FORMATS } from './backup';

export class Exporter {
  readonly select = byId<HTMLSelectElement>('ed-format');
  private dialog = byId<HTMLDialogElement>('ed-export-dialog');

  constructor(private ctx: Ctx) {
    const pref = getPref<string>('editor.exportFormat', '');
    if ((EXPORT_FORMATS as readonly string[]).includes(pref)) this.select.value = pref;
    this.select.addEventListener('change', () => setPref('editor.exportFormat', this.select.value));
  }

  /** Default the export format to the source format when it is exportable. */
  suggest(format: string): void {
    const mapped = format === 'ssa' ? 'ass' : format === 'dfxp' ? 'ttml' : format;
    if ((EXPORT_FORMATS as readonly string[]).includes(mapped)) this.select.value = mapped;
  }

  setFormat(format: string | undefined): void {
    if (format && (EXPORT_FORMATS as readonly string[]).includes(format)) this.select.value = format;
  }

  get format(): OutputFormat { return this.select.value as OutputFormat; }

  async run(): Promise<void> {
    const { store } = this.ctx;
    if (!store.cues.length) { this.ctx.status('error', t('error.noCues')); return; }
    const target = this.format;
    const doc: SubtitleDocument = { format: store.format, cues: store.cues.slice(), meta: store.meta, diagnostics: [] };
    let output: string, filename: string;
    try {
      const loss = analyzeLoss(doc, target);
      const notice = lossNotice(loss);
      if (notice && !(await this.confirmLoss(notice))) return;
      output = serializeSubtitle(doc, target);
      const base = store.name || `${store.project.name ?? ui('untitled')}.srt`;
      filename = safeFilename(replaceExtension(base, extensionFor(target)));
      downloadText(filename, output, mimeFor(target));
    } catch (error) {
      this.ctx.status('error', t('error.generic', { message: (error as Error).message }));
      return;
    }
    store.markSaved();
    const message = t('status.downloaded', { filename });
    this.ctx.status('success', message);
    announce(message);
  }

  private confirmLoss(notice: ReturnType<typeof lossNotice> & object): Promise<boolean> {
    byId('ed-export-format').textContent = formatLabel(this.format);
    byId('ed-export-notice').replaceChildren(renderNotice(notice));
    return new Promise(resolve => {
      const done = () => { this.dialog.removeEventListener('close', done); resolve(this.dialog.returnValue === 'ok'); };
      this.dialog.returnValue = '';
      this.dialog.addEventListener('close', done);
      openDialog(this.dialog, byId('ed-export-confirm'));
    });
  }
}
