/**
 * Translation workflow: load a subtitle, export numbered text, import the translation, review it side by side
 * and rebuild a timed file. Optional on-device translation via the browser's built-in Translator API.
 * Nothing is sent anywhere by this page; drafts are stored only when the user clicks "Save draft".
 */
import '../../styles/tools/language.css';
import {
  analyzeLoss, buildBilingual, exportForTranslation, extensionFor, importTranslation, mimeFor, parseSubtitle,
  serializeSubtitle, stripMarkup, translationRows,
  type AlignmentRow, type Cue, type OutputFormat, type SubtitleDocument, type SubtitleFormat, type TranslationRow
} from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { setStatus } from '../lib/status';
import { byId, debounce, el } from '../lib/dom';
import { copyText, downloadText } from '../lib/download';
import { diagnosticsNotice, lossNotice, renderNotice, type Notice } from '../lib/notice';
import { formatLabel, formatNumber, locale, t, ui } from '../lib/i18n';
import { readJson, remove, writeJson } from '../lib/storage';
import { baseName, cueList, errorMessage, parseInput } from '../tools/language/common';
import { isTranslated, TranslationEditor } from '../tools/language/editor';
import { detectLanguage, hasLanguageDetector, hasTranslator, translateOnDevice, translatorAvailability } from '../tools/language/on-device';
import { SAMPLE_EN } from '../tools/language/samples';

interface Source { input: LoadedInput; doc: SubtitleDocument; rows: TranslationRow[] }
interface Draft { v: 1; name: string; sourceText: string; translations: string[]; savedAt: number }

const DRAFT_KEY = 'ss-translator-draft';
const status = byId('status');
const exportStatus = byId('export-status');
const importStatus = byId('import-status');
const importReport = byId('import-report');
const draftStatus = byId('draft-status');
const progressText = byId('progress-text');
const progressBar = byId<HTMLProgressElement>('progress-bar');
const missingOnly = byId<HTMLInputElement>('missing-only');
const exportPreview = byId('export-preview');
const panels = ['export-panel', 'import-panel', 'ondevice-panel', 'editor-panel', 'build-panel'].map(id => byId(id));
const output = createOutput(byId('result'), { status });

let source: Source | null = null;
let values: string[] = [];
let dirty = false;
const editor = new TranslationEditor(byId('editor-table'), [], values, () => { dirty = true; updateProgressSoon(); });

/* ---------- progress ---------- */
function updateProgress() {
  const total = source?.rows.length ?? 0;
  const done = editor.translatedCount();
  progressText.textContent = ui('progress', { done: formatNumber(done), total: formatNumber(total) });
  progressBar.max = Math.max(1, total);
  progressBar.value = done;
}
const updateProgressSoon = debounce(updateProgress, 250);

/* ---------- loading ---------- */
function setSource(input: LoadedInput, doc: SubtitleDocument, restored?: string[]) {
  const rows = translationRows(doc.cues);
  source = { input, doc, rows };
  values = rows.map((_, i) => (restored && typeof restored[i] === 'string' ? restored[i] : ''));
  dirty = false;
  panels.forEach(p => { p.hidden = false; });
  editor.setData(rows, values);
  updateProgress();
  updateExportPreview();
  importReport.replaceChildren();
  setStatus(importStatus, 'info', '');
  output.clear();
  const notice = diagnosticsNotice(doc.diagnostics);
  setStatus(status, 'success', ui('loaded', { name: input.name, format: formatLabel(doc.format), count: formatNumber(rows.length) }));
  importReport.replaceChildren(...(notice ? [renderNotice(notice)] : []));
}

function confirmDiscard(): boolean {
  return !source || editor.translatedCount() === 0 || !dirty || window.confirm(ui('confirmDiscard'));
}

const sourceZone = bindDropzone(byId('source'), {
  onLoad: inputs => {
    const input = inputs[0];
    if (!input) return;
    if (!confirmDiscard()) { if (source) sourceZone.showLoaded([source.input]); return; }
    try { setSource(input, parseInput(input)); } catch (error) { setStatus(status, 'error', errorMessage(error)); }
  },
  sample: () => SAMPLE_EN,
  onClear: () => {
    if (!confirmDiscard()) { if (source) sourceZone.showLoaded([source.input]); return; }
    source = null; values = []; dirty = false;
    editor.setData([], values);
    panels.forEach(p => { p.hidden = true; });
    output.clear();
    setStatus(status, 'info', '');
  },
  onError: message => setStatus(status, 'error', message)
});

/* ---------- export for translation ---------- */
const exportFormat = (): 'txt' | 'json' => (document.querySelector<HTMLInputElement>('input[name=export-format]:checked')?.value === 'json' ? 'json' : 'txt');
function exportText(): string | null {
  if (!source) return null;
  try { return exportForTranslation(source.doc.cues, exportFormat()); } catch (error) { setStatus(exportStatus, 'error', errorMessage(error)); return null; }
}
function updateExportPreview() {
  const text = exportText();
  exportPreview.textContent = text === null ? '' : text.length > 100_000 ? text.slice(0, 100_000) + '\n…' : text;
}
document.querySelectorAll<HTMLInputElement>('input[name=export-format]').forEach(r => r.addEventListener('change', updateExportPreview));
byId('export-download').addEventListener('click', () => {
  const text = exportText();
  if (text === null || !source) return;
  const fmt = exportFormat();
  const filename = `${baseName(source.input.name)}.for-translation.${fmt}`;
  downloadText(filename, text, fmt === 'json' ? 'application/json' : 'text/plain');
  setStatus(exportStatus, 'success', t('status.downloaded', { filename }));
});
byId('export-copy').addEventListener('click', async () => {
  const text = exportText();
  if (text === null) return;
  const ok = await copyText(text);
  setStatus(exportStatus, ok ? 'success' : 'error', ok ? t('status.copied') : t('status.copyFailed'));
});

/* ---------- import translation ---------- */
const SUBTITLE_FORMATS: SubtitleFormat[] = ['srt', 'vtt', 'ass', 'ssa', 'sbv', 'ttml', 'dfxp'];

/** Returns translated text per source index (undefined = no translation), plus missing/extra info. */
function readTranslation(input: LoadedInput, src: Source): { texts: (string | undefined)[]; missing: number[]; extra: number; byOrder: boolean } {
  const total = src.doc.cues.length;
  // A fully translated subtitle file (timings included) is matched by cue order.
  if (input.format && SUBTITLE_FORMATS.includes(input.format)) {
    const doc = parseSubtitle(input.text, { filename: input.name, format: input.format, lenient: true });
    if (doc.cues.length) {
      const texts = src.doc.cues.map((_, i) => doc.cues[i]?.text);
      const missing = texts.flatMap((v, i) => (isTranslated(v) ? [] : [i]));
      return { texts, missing, extra: Math.max(0, doc.cues.length - total), byOrder: true };
    }
  }
  const result = importTranslation(src.doc.cues, input.text);
  const missingSet = new Set(result.missing);
  const sameLength = result.cues.length === total;
  const byId = new Map(result.cues.map(c => [c.id, c.text]));
  const texts = src.doc.cues.map((cue, i) => {
    if (missingSet.has(i)) return undefined;
    const text = sameLength ? result.cues[i]?.text : byId.get(cue.id);
    return isTranslated(text) ? text : undefined;
  });
  const missing = texts.flatMap((v, i) => (v === undefined ? [i] : []));
  return { texts, missing, extra: result.extra, byOrder: false };
}

const translatedZone = bindDropzone(byId('translated'), {
  acceptHandoff: false,
  onLoad: inputs => {
    const input = inputs[0];
    if (!input || !source) { setStatus(importStatus, 'error', ui('importNeedSource')); translatedZone.clear(); return; }
    try {
      if (!input.text.trim()) throw new Error(t('error.empty'));
      const { texts, missing, extra, byOrder } = readTranslation(input, source);
      let imported = 0, replaced = 0;
      texts.forEach((text, i) => {
        if (text === undefined) return;
        const clean = text.replace(/\r\n?/g, '\n');
        if (isTranslated(values[i]) && values[i] !== clean) replaced++;
        editor.setValue(i, clean);
        imported++;
      });
      dirty = true;
      editor.refresh();
      updateProgress();
      const notices: Notice[] = [];
      if (byOrder) notices.push({ kind: 'info', text: ui('importByOrder') });
      if (replaced) notices.push({ kind: 'info', text: ui('importReplaced', { count: replaced }) });
      if (missing.length) notices.push({ kind: 'warning', title: ui('importMissingTitle', { count: missing.length }), text: ui('importMissingList', { list: cueList(missing) }) });
      if (extra) notices.push({ kind: 'warning', title: ui('importExtraTitle', { count: extra }), text: ui('importExtraHint') });
      const reportNodes: Node[] = notices.map(renderNotice);
      if (missing.length) {
        reportNodes.push(el('button', { type: 'button', className: 'btn btn--sm', text: ui('reviewMissing'), on: { click: () => {
          missingOnly.checked = true; editor.setMissingOnly(true); editor.focusNextMissing();
        } } }));
      }
      importReport.replaceChildren(...reportNodes);
      setStatus(importStatus, imported ? (missing.length || extra ? 'warning' : 'success') : 'error',
        imported ? ui('importDone', { count: formatNumber(imported), total: formatNumber(source.rows.length) }) : ui('importNothing'));
    } catch (error) {
      setStatus(importStatus, 'error', errorMessage(error));
    }
  },
  onError: message => setStatus(importStatus, 'error', message)
});
document.querySelectorAll<HTMLTextAreaElement>('.dropzone__paste textarea').forEach(area => { area.dir = 'auto'; });

/* ---------- editor controls ---------- */
missingOnly.addEventListener('change', () => editor.setMissingOnly(missingOnly.checked));
byId('next-missing').addEventListener('click', () => {
  if (!editor.focusNextMissing()) setStatus(status, 'success', ui('allTranslated'));
});

/* ---------- rebuild ---------- */
const SOURCE_OUTPUT: Record<SubtitleFormat, OutputFormat> = { srt: 'srt', vtt: 'vtt', ass: 'ass', ssa: 'ass', sbv: 'sbv', ttml: 'ttml', dfxp: 'ttml', txt: 'txt' };
const cleanText = (text: string): string => text.replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/\s+$/, '')).join('\n').trim();

/** Source cue with translated text. ASS raw event text is dropped so the translation is what gets written. */
function translatedCue(cue: Cue, text: string): Cue {
  const copy: Cue = { ...cue, text: cleanText(text) };
  if (cue.ass) copy.ass = { ...cue.ass, rawText: undefined };
  return copy;
}

function missingCount(): number { return source ? source.rows.length - editor.translatedCount() : 0; }

byId('build-translated').addEventListener('click', () => {
  if (!source) return;
  const src = source;
  const choice = byId<HTMLSelectElement>('out-format').value;
  const format: OutputFormat = choice === 'source' ? SOURCE_OUTPUT[src.doc.format] ?? 'srt' : choice as OutputFormat;
  const skip = byId<HTMLSelectElement>('untranslated').value === 'skip';
  try {
    const cues = src.doc.cues.flatMap((cue, i) => (isTranslated(values[i]) ? [translatedCue(cue, values[i])] : skip ? [] : [cue]));
    if (!cues.length) throw new Error(ui('nothingToBuild'));
    const doc: SubtitleDocument = { ...src.doc, cues };
    const text = serializeSubtitle(doc, format);
    const missing = missingCount();
    const notices: (Notice | null)[] = [];
    if (missing) notices.push({ kind: 'warning', text: skip ? ui('buildSkipped', { count: missing }) : ui('buildKeptOriginal', { count: missing }) });
    if (format !== SOURCE_OUTPUT[src.doc.format]) notices.push(lossNotice(analyzeLoss(doc, format)));
    output.show({
      text, filename: `${baseName(src.input.name)}.translated.${extensionFor(format)}`, mime: mimeFor(format),
      meta: [t('output.cues', { count: cues.length }), formatLabel(format)], notices, handoff: format !== 'txt'
    });
    setStatus(status, 'success', t('status.done'));
  } catch (error) {
    setStatus(status, 'error', errorMessage(error));
  }
});

byId('build-bilingual').addEventListener('click', () => {
  if (!source) return;
  const src = source;
  const format = byId<HTMLSelectElement>('bi-format').value as OutputFormat;
  const originalFirst = byId<HTMLSelectElement>('bi-order').value !== 'translation';
  try {
    const translated = src.doc.cues.map((cue, i) => translatedCue(cue, values[i] ?? ''));
    const rows: AlignmentRow[] = src.doc.cues.map((_, i) => (isTranslated(values[i]) ? { primary: i, secondary: i, deltaMs: 0 } : { primary: i }));
    const cues = buildBilingual(src.doc.cues, translated, rows, { primaryFirst: originalFirst });
    const text = serializeSubtitle(cues, format);
    const missing = missingCount();
    output.show({
      text, filename: `${baseName(src.input.name)}.bilingual.${extensionFor(format)}`, mime: mimeFor(format),
      meta: [t('output.cues', { count: cues.length }), formatLabel(format)],
      notices: missing ? [{ kind: 'warning', text: ui('bilingualMissing', { count: missing }) }] : []
    });
    setStatus(status, 'success', t('status.done'));
  } catch (error) {
    setStatus(status, 'error', errorMessage(error));
  }
});

/* ---------- on-device translation (optional, explicit) ---------- */
const odUnavailable = byId('ondevice-unavailable');
const odControls = byId('ondevice-controls');
const odSource = byId<HTMLSelectElement>('od-source');
const odTarget = byId<HTMLSelectElement>('od-target');
const odDetect = byId<HTMLButtonElement>('od-detect');
const odStart = byId<HTMLButtonElement>('od-start');
const odCancel = byId<HTMLButtonElement>('od-cancel');
const odProgress = byId<HTMLProgressElement>('od-progress');
const odStatus = byId('od-status');
const odOnlyMissing = byId<HTMLInputElement>('od-only-missing');
let odController: AbortController | null = null;

function selectLanguage(select: HTMLSelectElement, code: string): boolean {
  const options = Array.from(select.options);
  const exact = options.find(o => o.value.toLowerCase() === code.toLowerCase());
  const base = options.find(o => o.value.toLowerCase() === code.split('-')[0].toLowerCase());
  const hit = exact ?? base;
  if (hit) select.value = hit.value;
  return Boolean(hit);
}
const languageName = (code: string): string => {
  try { return new Intl.DisplayNames([locale(), 'en'], { type: 'language' }).of(code) ?? code; } catch { return code; }
};

if (hasTranslator()) {
  odControls.hidden = false;
  odDetect.hidden = !hasLanguageDetector();
  // Default the target to the interface language when it differs from the source.
  const uiLang = locale().split('-')[0];
  if (uiLang && uiLang !== odSource.value) selectLanguage(odTarget, uiLang);
} else {
  odUnavailable.hidden = false;
}

odDetect.addEventListener('click', async () => {
  if (!source) return;
  setStatus(odStatus, 'loading', ui('onDeviceDetecting'));
  const sample = source.doc.cues.slice(0, 40).map(c => stripMarkup(c.text)).join('\n');
  const code = await detectLanguage(sample);
  if (code && selectLanguage(odSource, code)) setStatus(odStatus, 'success', ui('onDeviceDetected', { language: languageName(code) }));
  else setStatus(odStatus, 'warning', ui('onDeviceNotDetected'));
});

function setRunning(running: boolean) {
  odStart.disabled = running;
  odDetect.disabled = running;
  odSource.disabled = running;
  odTarget.disabled = running;
  odCancel.hidden = !running;
  odProgress.hidden = !running;
}

odStart.addEventListener('click', async () => {
  if (!source || odController) return;
  const sourceLanguage = odSource.value, targetLanguage = odTarget.value;
  if (sourceLanguage === targetLanguage) { setStatus(odStatus, 'error', ui('onDeviceSameLanguage')); return; }
  const items = source.doc.cues
    .map((cue, index) => ({ index, text: stripMarkup(cue.text) }))
    .filter(item => item.text.trim() && (!odOnlyMissing.checked || !isTranslated(values[item.index])));
  if (!items.length) { setStatus(odStatus, 'info', ui('onDeviceNothing')); return; }
  const pair = { source: languageName(sourceLanguage), target: languageName(targetLanguage) };
  const controller = new AbortController();
  odController = controller;
  setRunning(true);
  odProgress.max = items.length;
  odProgress.value = 0;
  try {
    const availability = await translatorAvailability(sourceLanguage, targetLanguage);
    if (availability === 'unavailable') { setStatus(odStatus, 'error', ui('onDevicePairUnavailable', pair)); return; }
    setStatus(odStatus, 'loading', availability === 'available' ? ui('onDeviceStarting') : ui('onDeviceDownloading'));
    const outcome = await translateOnDevice({
      sourceLanguage, targetLanguage, items, signal: controller.signal,
      onDownload: fraction => setStatus(odStatus, 'loading', ui('onDeviceDownloadProgress', { percent: Math.round(Math.max(0, Math.min(1, fraction)) * 100) })),
      onProgress: (done, total) => {
        odProgress.value = done;
        if (done === 1 || done % 10 === 0 || done === total) setStatus(odStatus, 'loading', ui('onDeviceProgress', { done, total }));
      },
      onResult: (index, text) => { editor.setValue(index, text); dirty = true; updateProgressSoon(); }
    });
    editor.refresh();
    updateProgress();
    const failed = outcome.failed.length ? ` ${ui('onDeviceFailed', { list: cueList(outcome.failed) })}` : '';
    if (outcome.cancelled) setStatus(odStatus, 'warning', ui('onDeviceCancelled', { count: outcome.done }) + failed);
    else setStatus(odStatus, outcome.failed.length ? 'warning' : 'success', ui('onDeviceDone', { count: outcome.done }) + failed);
  } catch (error) {
    if (controller.signal.aborted) setStatus(odStatus, 'warning', ui('onDeviceCancelled', { count: 0 }));
    else setStatus(odStatus, 'error', ui('onDeviceError', { message: (error as Error)?.message ?? String(error) }));
  } finally {
    odController = null;
    setRunning(false);
  }
});
odCancel.addEventListener('click', () => odController?.abort());

/* ---------- drafts (only when the user asks) ---------- */
const saveDraftBtn = byId<HTMLButtonElement>('save-draft');
const deleteDraftBtn = byId<HTMLButtonElement>('delete-draft');
const restoreBox = byId('draft-restore');

function readDraft(): Draft | null {
  const d = readJson<Draft | null>(DRAFT_KEY, null);
  return d && d.v === 1 && typeof d.sourceText === 'string' && Array.isArray(d.translations) && typeof d.name === 'string' ? d : null;
}
const formatDate = (ms: number): string => {
  try { return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(ms); } catch { return new Date(ms).toISOString(); }
};

function deleteDraft() {
  remove(DRAFT_KEY);
  deleteDraftBtn.hidden = true;
  restoreBox.replaceChildren();
  restoreBox.hidden = true;
  setStatus(draftStatus, 'success', ui('draftDeleted'));
}

saveDraftBtn.addEventListener('click', () => {
  if (!source) return;
  const draft: Draft = { v: 1, name: source.input.name, sourceText: source.input.text, translations: values.slice(), savedAt: Date.now() };
  if (writeJson(DRAFT_KEY, draft)) {
    deleteDraftBtn.hidden = false;
    dirty = false;
    setStatus(draftStatus, 'success', ui('draftSaved', { time: formatDate(draft.savedAt) }));
  } else {
    setStatus(draftStatus, 'error', ui('draftFailed'));
  }
});
deleteDraftBtn.addEventListener('click', deleteDraft);

const existing = readDraft();
if (existing) {
  deleteDraftBtn.hidden = false;
  const done = existing.translations.filter(isTranslated).length;
  const restore = el('button', { type: 'button', className: 'btn btn--sm btn--primary', text: ui('draftRestore') });
  const discard = el('button', { type: 'button', className: 'btn btn--sm btn--ghost', text: ui('draftDelete') });
  restore.addEventListener('click', () => {
    const draft = readDraft();
    if (!draft) { deleteDraft(); return; }
    if (!confirmDiscard()) return;
    try {
      const input: LoadedInput = { name: draft.name, text: draft.sourceText, encoding: 'utf-8', format: null, size: draft.sourceText.length, source: 'paste' };
      const doc = parseInput(input);
      input.format = doc.format;
      setSource(input, doc, draft.translations);
      sourceZone.showLoaded([input]);
      restoreBox.hidden = true;
      setStatus(draftStatus, 'success', ui('draftRestored'));
    } catch (error) {
      setStatus(status, 'error', errorMessage(error));
    }
  });
  discard.addEventListener('click', deleteDraft);
  restoreBox.hidden = false;
  restoreBox.replaceChildren(el('div', { className: 'notice notice--info lang-draft-notice' },
    el('div', {},
      el('p', { className: 'notice__title', text: ui('draftFound') }),
      el('p', { 'data-user-content': '', text: ui('draftFoundDetail', { name: existing.name, date: formatDate(existing.savedAt), done: formatNumber(done), total: formatNumber(existing.translations.length) }) }),
      el('div', { className: 'cluster' }, restore, discard))));
}

/* Warn before leaving with unsaved, unexported translation work. */
addEventListener('beforeunload', event => {
  if (dirty && editor.translatedCount() > 0) { event.preventDefault(); event.returnValue = ''; }
});
