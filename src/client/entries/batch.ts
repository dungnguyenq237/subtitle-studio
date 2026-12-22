/** Batch Subtitle Converter: many files → one target format, sequential Worker processing, ZIP download. */
import '../../styles/tools/repair.css';
import { compatibleOutputs, mimeFor, safeFilename, uniqueFilenames, type OutputFormat, type SubtitleFormat } from '../../core';
import { byId, el, svgIcon } from '../lib/dom';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { setStatus } from '../lib/status';
import { downloadBlob } from '../lib/download';
import { describe, formatBytes, formatLabel, formatNumber, has, t, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import { track, bucket } from '../lib/analytics';
import { batchSamples } from '../tools/repair/samples';
import { OUTPUT_FORMATS, splitName } from '../tools/repair/common';
import { BatchEngine, CancelledError } from '../tools/repair/batch-engine';
import type { ConvertLossItem } from '../tools/repair/convert-job';

type Status = 'queued' | 'converting' | 'done' | 'failed' | 'cancelled';

interface Item {
  id: number;
  name: string;
  /** Decoded input text (kept so the batch can be re-run with other settings). */
  text: string;
  format: SubtitleFormat | null;
  encoding: string;
  size: number;
  /** '' = use the shared target. */
  target: OutputFormat | '';
  status: Status;
  message?: string;
  result?: { blob: Blob; filename: string; cues: number; clamped: number; loss: ConvertLossItem[] };
  row: HTMLTableRowElement;
  statusCell: HTMLElement;
  targetSelect: HTMLSelectElement;
  downloadBtn: HTMLButtonElement;
  removeBtn: HTMLButtonElement;
}

const MAX_FILES = 500;
const root = byId('batch-root');
const MAX_TOTAL = Number(root.dataset.maxBatchBytes) || 50 * 1024 * 1024;
const zone = byId('batch-source');
const fileInput = zone.querySelector<HTMLInputElement>('input[type=file]')!;
const status = byId('batch-status');
const targetSelect = byId<HTMLSelectElement>('batch-target');
const offsetInput = byId<HTMLInputElement>('batch-offset');
const bomBox = byId<HTMLInputElement>('batch-bom');
const eolSelect = byId<HTMLSelectElement>('batch-eol');
const convertBtn = byId<HTMLButtonElement>('batch-convert');
const cancelBtn = byId<HTMLButtonElement>('batch-cancel');
const retryBtn = byId<HTMLButtonElement>('batch-retry');
const clearBtn = byId<HTMLButtonElement>('batch-clear');
const zipBtn = byId<HTMLButtonElement>('batch-zip');
const progress = byId<HTMLProgressElement>('batch-progress');
const progressText = byId('batch-progress-text');
const filesPanel = byId('batch-files');
const rows = byId('batch-rows');
const totals = byId('batch-totals');
const modeNote = byId('batch-mode');

let items: Item[] = [];
let nextId = 1;
let running = false;
let token = { cancelled: false };
const engine = new BatchEngine();

const fmtName = (f: string) => (has(`ui.fmt.${f}`) ? ui(`fmt.${f}`) : formatLabel(f));
const totalBytes = () => items.reduce((n, i) => n + i.size, 0);
const sharedTarget = () => targetSelect.value as OutputFormat;
const targetOf = (item: Item): OutputFormat => item.target || sharedTarget();

/* ---------- settings ---------- */
function restoreSettings() {
  const target = getPref<string>('batch.target', 'vtt');
  if ((OUTPUT_FORMATS as string[]).includes(target)) targetSelect.value = target;
  bomBox.checked = getPref<boolean>('batch.bom', false) === true;
  eolSelect.value = getPref<string>('batch.eol', 'lf') === 'crlf' ? 'crlf' : 'lf';
}
targetSelect.addEventListener('change', () => { setPref('batch.target', targetSelect.value); items.forEach(refreshTargetOptions); });
bomBox.addEventListener('change', () => setPref('batch.bom', bomBox.checked));
eolSelect.addEventListener('change', () => setPref('batch.eol', eolSelect.value));

function readOffset(): number | null {
  const raw = offsetInput.value.trim();
  const value = raw === '' ? 0 : Number(raw);
  const valid = Number.isFinite(value) && Number.isInteger(value) && Math.abs(value) <= 24 * 3600 * 1000;
  offsetInput.setAttribute('aria-invalid', String(!valid));
  return valid ? value : null;
}
offsetInput.addEventListener('input', () => { readOffset(); });

/* ---------- rows ---------- */
function compatible(format: SubtitleFormat | null): OutputFormat[] {
  if (!format) return OUTPUT_FORMATS;
  try { const list = compatibleOutputs(format); return list.length ? list : OUTPUT_FORMATS; } catch { return OUTPUT_FORMATS; }
}

function refreshTargetOptions(item: Item) {
  const select = item.targetSelect;
  const keep = item.target;
  select.replaceChildren(
    el('option', { value: '', text: ui('targetShared', { format: fmtName(sharedTarget()) }) }),
    ...compatible(item.format).map(f => el('option', { value: f, text: fmtName(f) })));
  select.value = keep && compatible(item.format).includes(keep) ? keep : '';
}

function statusNode(item: Item): Node[] {
  const label = (icon: string, text: string, cls: string) => el('span', { className: `batch-status batch-status--${cls}` }, svgIcon(icon, 16), el('span', { text }));
  switch (item.status) {
    case 'queued': return [label('info', ui('status.queued'), 'queued')];
    case 'converting': return [label('loader', ui('status.converting'), 'converting')];
    case 'cancelled': return [label('x', ui('status.cancelled'), 'cancelled')];
    case 'failed': return [label('alert', ui('status.failed'), 'failed'), el('p', { className: 'batch-status__msg', text: item.message ?? '' })];
    case 'done': {
      const r = item.result!;
      const notes: string[] = [];
      if (r.clamped) notes.push(ui('clampedNote', { count: formatNumber(r.clamped) }));
      if (r.loss.length) notes.push(ui('lossNote', { items: r.loss.map(l => (has(`loss.${l.code}`) ? t(`loss.${l.code}`, { count: l.count }) : l.message)).join('; ') }));
      return [label('check', ui('status.done', { count: formatNumber(r.cues), format: fmtName(targetOf(item)) }), 'done'),
        ...notes.map(n => el('p', { className: 'batch-status__msg', text: n }))];
    }
  }
}

function updateRow(item: Item) {
  item.statusCell.replaceChildren(...statusNode(item));
  item.row.dataset.status = item.status;
  item.downloadBtn.disabled = item.status !== 'done' || running;
  item.removeBtn.disabled = running;
  item.targetSelect.disabled = running;
}

function createItem(input: LoadedInput): Item {
  const id = nextId++;
  const targetSel = el('select', { className: 'select select--compact', id: `batch-target-${id}`, 'aria-label': ui('targetFor', { name: input.name }) });
  const downloadBtn = el('button', { type: 'button', className: 'btn btn--sm', disabled: true, 'aria-label': ui('downloadOne', { name: input.name }) }, svgIcon('file', 14), el('span', { text: ui('downloadShort') }));
  const removeBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': t('drop.remove', { name: input.name }) }, svgIcon('x', 16));
  const statusCell = el('td', { className: 'batch-cell-status' });
  const row = el('tr', {},
    el('td', { className: 'batch-cell-name' }, el('span', { className: 'batch-name', text: input.name, title: input.name, 'data-user-content': '' }), el('span', { className: 'field__hint', text: formatBytes(input.size) })),
    el('td', { text: `${formatLabel(input.format)} · ${input.encoding}` }),
    el('td', {}, targetSel),
    statusCell,
    el('td', { className: 'batch-cell-actions' }, downloadBtn, removeBtn));
  const item: Item = {
    id, name: input.name, text: input.text, format: input.format, encoding: input.encoding, size: input.size,
    target: '', status: 'queued', row, statusCell, targetSelect: targetSel, downloadBtn, removeBtn
  };
  refreshTargetOptions(item);
  targetSel.addEventListener('change', () => {
    item.target = targetSel.value as OutputFormat | '';
    if (item.status === 'done') { item.status = 'queued'; item.result = undefined; updateRow(item); updateControls(); }
  });
  downloadBtn.addEventListener('click', () => {
    if (!item.result) return;
    const name = outputNames().get(item) ?? item.result.filename;
    downloadBlob(name, item.result.blob);
    setStatus(status, 'success', t('status.downloaded', { filename: name }));
  });
  removeBtn.addEventListener('click', () => {
    if (running) return;
    items = items.filter(i => i !== item);
    item.row.remove();
    item.result = undefined;
    updateControls();
    (rows.querySelector<HTMLButtonElement>('.icon-btn') ?? convertBtn).focus();
  });
  updateRow(item);
  return item;
}

function updateControls() {
  const failed = items.filter(i => i.status === 'failed').length;
  const retryable = items.filter(i => i.status === 'failed' || i.status === 'cancelled').length;
  const done = items.filter(i => i.status === 'done').length;
  filesPanel.hidden = items.length === 0;
  convertBtn.disabled = running || items.length === 0;
  cancelBtn.hidden = !running;
  cancelBtn.disabled = !running;
  retryBtn.disabled = running || retryable === 0;
  clearBtn.disabled = running || items.length === 0;
  zipBtn.disabled = running || done === 0;
  totals.textContent = items.length
    ? ui('totals', { count: formatNumber(items.length), size: formatBytes(totalBytes()), limit: formatBytes(MAX_TOTAL), done: formatNumber(done), failed: formatNumber(failed) })
    : '';
  items.forEach(i => { i.downloadBtn.disabled = i.status !== 'done' || running; i.removeBtn.disabled = running; i.targetSelect.disabled = running; });
}

/* ---------- loading ---------- */
function addInputs(inputs: LoadedInput[]) {
  if (running) { setStatus(status, 'warning', ui('busy')); return; }
  let rejected = 0;
  let total = totalBytes();
  const fresh: Item[] = [];
  for (const input of inputs) {
    if (items.length + fresh.length >= MAX_FILES || total + input.size > MAX_TOTAL) { rejected++; continue; }
    total += input.size;
    // Keep only the decoded text; the raw bytes are not needed after decoding.
    fresh.push(createItem({ ...input, bytes: undefined }));
  }
  items.push(...fresh);
  rows.append(...fresh.map(i => i.row));
  updateControls();
  if (rejected) setStatus(status, 'warning', ui('rejected', { count: formatNumber(rejected), files: formatNumber(MAX_FILES), size: formatBytes(MAX_TOTAL) }));
  else if (fresh.length) setStatus(status, 'info', ui('added', { count: formatNumber(fresh.length) }));
}

/** Refuse oversized selections before the shared dropzone reads every file into memory. */
function precheck(files: FileList): boolean {
  if (running) { setStatus(status, 'warning', ui('busy')); return false; }
  const size = Array.from(files).reduce((n, f) => n + f.size, 0);
  if (items.length + files.length > MAX_FILES) {
    setStatus(status, 'error', ui('tooManyFiles', { count: formatNumber(files.length), max: formatNumber(MAX_FILES - items.length) }));
    return false;
  }
  if (totalBytes() + size > MAX_TOTAL) {
    setStatus(status, 'error', ui('tooLargeBatch', { size: formatBytes(totalBytes() + size), limit: formatBytes(MAX_TOTAL) }));
    return false;
  }
  return true;
}
// Registered before bindDropzone so these run first and can stop the shared handlers.
fileInput.addEventListener('change', event => {
  if (fileInput.files?.length && !precheck(fileInput.files)) { event.stopImmediatePropagation(); fileInput.value = ''; }
});
zone.addEventListener('drop', event => {
  const files = event.dataTransfer?.files;
  if (!files?.length || precheck(files)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  // Let the shared handler reset its drag state with an empty drop.
  let reset: Event;
  try { reset = new DragEvent('drop', { cancelable: true }); } catch { reset = new Event('drop', { cancelable: true }); }
  zone.dispatchEvent(reset);
}, { capture: true });

/* ---------- conversion ---------- */
function errorFor(error: { code: string; message: string; params?: Record<string, string | number> }): string {
  if (error.code === 'no-cues') return t('error.noCues');
  if (error.code === 'internal') return t('error.generic', { message: error.message });
  return describe({ code: error.code, message: error.message, params: error.params });
}

async function run(queue: Item[]) {
  if (running || !queue.length) return;
  const offsetMs = readOffset();
  if (offsetMs === null) { setStatus(status, 'error', ui('badOffset')); offsetInput.focus(); return; }
  running = true;
  const runToken = { cancelled: false };
  token = runToken;
  for (const item of queue) { item.status = 'queued'; item.message = undefined; item.result = undefined; updateRow(item); }
  updateControls();
  progress.max = queue.length;
  progress.value = 0;
  modeNote.hidden = !engine.usingFallback;
  let processed = 0;
  const lineEnding = eolSelect.value === 'crlf' ? '\r\n' : '\n';
  for (const item of queue) {
    if (runToken.cancelled) break;
    if (!items.includes(item)) continue;
    item.status = 'converting';
    updateRow(item);
    progressText.textContent = ui('progress', { done: formatNumber(processed), total: formatNumber(queue.length), name: item.name });
    const target = targetOf(item);
    try {
      const response = await engine.convert({ id: item.id, text: item.text, filename: item.name, target, offsetMs, bom: bomBox.checked, lineEnding });
      if (runToken.cancelled) break;
      if (response.ok) {
        item.status = 'done';
        item.result = {
          blob: new Blob([response.output as BlobPart], { type: `${mimeFor(target)};charset=utf-8` }),
          filename: response.filename, cues: response.cues, clamped: response.clamped, loss: response.loss
        };
      } else {
        item.status = 'failed';
        item.message = errorFor(response.error);
      }
    } catch (error) {
      if (error instanceof CancelledError || runToken.cancelled) break;
      item.status = 'failed';
      item.message = t('error.generic', { message: error instanceof Error ? error.message : String(error) });
    }
    processed++;
    progress.value = processed;
    updateRow(item);
    modeNote.hidden = !engine.usingFallback;
  }
  running = false;
  if (runToken.cancelled) for (const item of queue) if (item.status === 'converting' || item.status === 'queued') item.status = 'cancelled';
  items.forEach(updateRow);
  updateControls();
  const done = queue.filter(i => i.status === 'done').length;
  const failed = queue.filter(i => i.status === 'failed').length;
  progressText.textContent = ui('progressDone', { done: formatNumber(processed), total: formatNumber(queue.length) });
  if (runToken.cancelled) {
    setStatus(status, 'warning', ui('statusCancelled', { done: formatNumber(done), skipped: formatNumber(queue.length - processed) }));
  } else {
    setStatus(status, failed ? 'warning' : 'success', failed
      ? ui('statusPartial', { done: formatNumber(done), failed: formatNumber(failed) })
      : ui('statusDone', { done: formatNumber(done) }));
    track('batch_completed', { tool: 'batch-subtitle-converter', to: sharedTarget(), files: bucket(queue.length) });
  }
}

convertBtn.addEventListener('click', () => { void run([...items]); });
retryBtn.addEventListener('click', () => { void run(items.filter(i => i.status === 'failed' || i.status === 'cancelled')); });
cancelBtn.addEventListener('click', () => {
  if (!running) return;
  token.cancelled = true;
  engine.cancel();
  setStatus(status, 'loading', ui('cancelling'));
  convertBtn.focus();
});
clearBtn.addEventListener('click', () => {
  if (running) return;
  items.forEach(i => { i.result = undefined; });
  items = [];
  rows.replaceChildren();
  progress.value = 0;
  progressText.textContent = '';
  updateControls();
  dropzone.clear();
  setStatus(status, 'info', ui('cleared'));
});

/** Collision-safe download names for successful outputs (same mapping for single files and the ZIP). */
function outputNames(): Map<Item, string> {
  const done = items.filter(i => i.status === 'done' && i.result);
  const names = uniqueFilenames(done.map(i => {
    const { stem, ext } = splitName(i.result!.filename);
    return safeFilename(stem, ext);
  }));
  return new Map(done.map((item, index) => [item, names[index]]));
}

zipBtn.addEventListener('click', async () => {
  const names = outputNames();
  if (!names.size) return;
  zipBtn.dataset.loading = 'true';
  setStatus(status, 'loading', ui('zipping', { count: formatNumber(names.size) }));
  try {
    const { zipSync } = await import('fflate');
    const files: Record<string, Uint8Array> = {};
    for (const [item, name] of names) files[name] = new Uint8Array(await item.result!.blob.arrayBuffer());
    const zipped = zipSync(files, { level: 6 });
    const filename = safeFilename(`subtitles-${sharedTarget()}`, 'zip');
    downloadBlob(filename, new Blob([zipped as BlobPart], { type: 'application/zip' }));
    setStatus(status, 'success', ui('zipped', { count: formatNumber(names.size), filename }));
  } catch (error) {
    setStatus(status, 'error', t('error.generic', { message: error instanceof Error ? error.message : String(error) }));
  } finally {
    delete zipBtn.dataset.loading;
  }
});

restoreSettings();
const dropzone = bindDropzone(zone, {
  onLoad: addInputs,
  sample: batchSamples,
  onError: message => setStatus(status, 'error', message)
});
updateControls();
