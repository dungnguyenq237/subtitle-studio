/** Split Subtitles: cut one file into parts by time, cue number, duration, part count or hand-picked cues. */
import '../../styles/tools/timing.css';
import { safeFilename, splitSubtitles, uniqueFilenames, type Cue, type SplitSpec, type SubtitleDocument } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { $$, byId, debounce, el } from '../lib/dom';
import { cueTable } from '../lib/cue-table';
import { downloadText } from '../lib/download';
import { lossNotice, diagnosticsNotice, type Notice } from '../lib/notice';
import { setStatus, clearStatus } from '../lib/status';
import { formatLabel, t, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import {
  bindPrefRadios, bindPrefSelect, errorMessage, fileBase, loadDocument, outputName, parseClockList, parseIntList,
  renderCues, resolveFormat, setInvalid, shortClock
} from '../tools/timing/common';
import { SPLIT_SAMPLE } from '../tools/timing/samples';

const status = byId('split-status');
const timesInput = byId<HTMLInputElement>('split-times');
const cuesInput = byId<HTMLInputElement>('split-cues');
const minutesInput = byId<HTMLInputElement>('split-minutes');
const partsInput = byId<HTMLInputElement>('split-parts');
const customBox = byId('split-custom-table');
const resetBox = byId<HTMLInputElement>('split-reset');
const formatSelect = byId<HTMLSelectElement>('split-format');
const partsPanel = byId('split-parts-panel');
const partsList = byId('split-parts-list');
const outputRoot = byId('split-output');

let source: LoadedInput | null = null;
let doc: SubtitleDocument | null = null;
const points = new Set<number>();

const output = createOutput(outputRoot, { status, onReset: reset });
const dropzone = bindDropzone(byId('split-source'), {
  sample: () => SPLIT_SAMPLE,
  onLoad: inputs => load(inputs[0]),
  onClear: reset,
  onError: message => setStatus(status, 'error', message)
});

const getMethod = bindPrefRadios(document, 'split-method', 'timing.split.method', () => { syncMethod(); run(); });
bindPrefSelect(formatSelect, 'timing.split.format', () => run());
resetBox.checked = getPref<boolean>('timing.split.reset', false);
resetBox.addEventListener('change', () => { setPref('timing.split.reset', resetBox.checked); run(); });
minutesInput.value = String(getPref<number>('timing.split.minutes', 10));
const runSoon = debounce(() => run(), 250);
for (const input of [timesInput, cuesInput, partsInput]) input.addEventListener('input', runSoon);
minutesInput.addEventListener('input', () => { if (Number(minutesInput.value) > 0) setPref('timing.split.minutes', Number(minutesInput.value)); runSoon(); });

function syncMethod() {
  const method = getMethod();
  $$('.split-method').forEach(panel => { panel.hidden = panel.dataset.method !== method; });
}

/* ---------- custom split points ---------- */
function splitLabel(index: number): string {
  return index === 0 ? ui('firstPart') : points.has(index) ? ui('splitHere') : '';
}
function renderCustom() {
  if (!doc) { customBox.replaceChildren(); return; }
  customBox.replaceChildren(cueTable(doc.cues, {
    caption: ui('customCaption'), limit: 5000, plain: true, changed: points,
    extra: { header: ui('colSplit'), cell: (_cue, i) => el('span', { 'data-split-cell': '', text: splitLabel(i) }) },
    onSelect: toggle
  }));
}
function toggle(index: number) {
  if (index === 0) { setStatus(status, 'info', ui('customFirst')); return; }
  if (points.has(index)) points.delete(index); else points.add(index);
  const row = customBox.querySelector<HTMLElement>(`tr[data-index="${index}"]`);
  if (row) {
    if (points.has(index)) row.dataset.changed = 'true'; else delete row.dataset.changed;
    const cell = row.querySelector('[data-split-cell]');
    if (cell) cell.textContent = splitLabel(index);
  }
  run();
  setStatus(status, 'info', ui(points.has(index) ? 'customAdded' : 'customRemoved', { number: index + 1, parts: points.size + 1 }));
}

/* ---------- spec ---------- */
function buildSpec(cues: Cue[]): SplitSpec | { error: string } | { info: string } {
  const n = cues.length;
  [timesInput, cuesInput, minutesInput, partsInput].forEach(i => setInvalid(i, false));
  switch (getMethod()) {
    case 'cue': {
      const list = parseIntList(cuesInput.value);
      if (!cuesInput.value.trim()) return { info: ui('cuesEmpty') };
      if (!list || list.some(x => x < 2 || x > n)) { setInvalid(cuesInput, true); return { error: ui('cuesInvalid', { count: n }) }; }
      return { by: 'cue', at: [...new Set(list)].sort((a, b) => a - b) };
    }
    case 'duration': {
      const minutes = Number(minutesInput.value);
      if (!(minutes > 0) || !Number.isFinite(minutes)) { setInvalid(minutesInput, true); return { error: ui('minutesInvalid') }; }
      const every = Math.round(minutes * 60_000);
      const span = Math.max(...cues.map(c => c.end));
      if (span / every > 500) { setInvalid(minutesInput, true); return { error: ui('tooManyParts') }; }
      return { by: 'duration', every };
    }
    case 'count': {
      const parts = Number(partsInput.value);
      if (!Number.isInteger(parts) || parts < 2 || parts > Math.min(100, n)) { setInvalid(partsInput, true); return { error: ui('partsInvalid', { max: Math.min(100, n) }) }; }
      return { by: 'count', parts };
    }
    case 'custom': {
      if (!points.size) return { info: ui('customEmpty') };
      return { by: 'cue', at: [...points].map(i => i + 1).sort((a, b) => a - b) };
    }
    default: {
      if (!timesInput.value.trim()) return { info: ui('timesEmpty') };
      const list = parseClockList(timesInput.value);
      if (!list || list.some(x => x <= 0)) { setInvalid(timesInput, true); return { error: ui('timesInvalid') }; }
      return { by: 'time', at: [...new Set(list)].sort((a, b) => a - b) };
    }
  }
}

/* ---------- main ---------- */
function load(input: LoadedInput) {
  try { doc = loadDocument(input); source = input; } catch (error) {
    reset(); setStatus(status, 'error', (error as Error).message); return;
  }
  points.clear();
  const n = doc.cues.length;
  cuesInput.placeholder = n > 2 ? `${Math.ceil(n / 2) + 1}` : '2';
  partsInput.max = String(Math.min(100, n));
  renderCustom();
  dropzone.showLoaded([input], i => [formatLabel(doc!.format), t('output.cues', { count: n }), i.encoding !== 'utf-8' ? i.encoding : ''].filter(Boolean).join(' · '));
  setStatus(status, 'success', input.source === 'handoff' ? t('drop.handoff', { name: input.name }) : t('drop.loaded', { name: input.name, format: formatLabel(doc.format), count: n }));
  run(true);
}

function clearResult() {
  output.clear();
  partsPanel.hidden = true;
  partsList.replaceChildren();
}

function run(fresh = false) {
  if (!doc || !source) return;
  const cues = doc.cues;
  const spec = buildSpec(cues);
  if ('error' in spec) { clearResult(); setStatus(status, 'error', spec.error); return; }
  if ('info' in spec) { clearResult(); if (!fresh) setStatus(status, 'info', spec.info); return; }

  // Original timing (for the parts list) and, when requested, parts restarted at zero by the engine:
  // time/duration splits subtract the split point; cue-based splits move parts 2+ so their first cue starts at 0.
  let filled: Cue[][], outputs: Cue[][];
  try {
    filled = splitSubtitles(cues, spec).filter(p => p.length);
    outputs = resetBox.checked ? splitSubtitles(cues, spec, { resetTimestamps: true }).filter(p => p.length) : filled;
  } catch (error) {
    clearResult(); setStatus(status, 'error', errorMessage(error)); return;
  }
  if (filled.length < 2) { clearResult(); setStatus(status, 'info', ui('onePart')); return; }
  const expected = spec.by === 'time' || spec.by === 'cue' ? spec.at.length + 1 : spec.by === 'count' ? spec.parts : filled.length;
  const boundaries = spec.by === 'time' ? spec.at
    : spec.by === 'duration' ? Array.from({ length: Math.floor(Math.max(...cues.map(c => c.end)) / spec.every) }, (_, k) => (k + 1) * spec.every)
      : [];
  const crossing = cues.filter(c => boundaries.some(b => c.start < b && c.end > b)).length;

  let format: ReturnType<typeof resolveFormat>;
  let rendered: ReturnType<typeof renderCues>[];
  try {
    format = resolveFormat(formatSelect.value, doc.format);
    rendered = outputs.map(p => renderCues(doc!, p, format));
  } catch (error) { clearResult(); setStatus(status, 'error', errorMessage(error)); return; }
  const width = filled.length >= 100 ? 3 : filled.length >= 10 ? 2 : 1;
  const names = uniqueFilenames(filled.map((_, i) => outputName(source!.name, format, `.part${String(i + 1).padStart(width, '0')}`)));
  const zipName = safeFilename(`${fileBase(source.name)}.parts.zip`);

  renderParts(filled, names, rendered.map(r => r.text), rendered[0].mime);

  const notices: (Notice | null)[] = [rendered[0].loss ? lossNotice(rendered[0].loss) : null];
  if (spec.by === 'count' && filled.length !== expected) notices.push({ kind: 'info', text: ui('countAdjusted', { requested: expected, count: filled.length }) });
  else if (filled.length < expected) notices.push({ kind: 'info', text: ui('emptyParts', { count: expected - filled.length }) });
  if (crossing) notices.push({ kind: 'warning', text: ui('crossing', { count: crossing }) });
  if (fresh) notices.push(diagnosticsNotice(doc.diagnostics));
  output.show({
    text: '',
    filename: zipName,
    handoff: false,
    meta: [ui('partsCount', { count: filled.length }), t('output.cues', { count: filled.reduce((s, p) => s + p.length, 0) }), formatLabel(format)],
    notices,
    download: async () => {
      const { zipSync, strToU8 } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      names.forEach((name, i) => { files[name] = strToU8(rendered[i].text); });
      return new Blob([zipSync(files, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
    }
  });
  const label = outputRoot.querySelector('[data-download-label]');
  if (label) label.textContent = t('action.downloadZip');
  if (!fresh && status.dataset.kind !== 'success') clearStatus(status);
}

function renderParts(parts: Cue[][], names: string[], texts: string[], mime: string) {
  const rows = parts.map((part, i) => {
    const lastEnd = Math.max(...part.map(c => c.end));
    return el('tr', {},
      el('td', { className: 'split-name' }, el('span', { text: names[i], 'data-user-content': '' })),
      el('td', { className: 'num', text: String(part.length) }),
      el('td', { className: 'timecode', text: `${shortClock(part[0].start)} – ${shortClock(lastEnd)}` }),
      el('td', { className: 'timecode', text: shortClock(lastEnd - part[0].start) }),
      el('td', { className: 'actions' }, el('button', {
        type: 'button', className: 'btn btn--sm', text: t('action.download'),
        'aria-label': t('action.downloadFile', { filename: names[i] }),
        on: { click: () => { downloadText(names[i], texts[i], mime); setStatus(status, 'success', t('status.downloaded', { filename: names[i] })); } }
      })));
  });
  partsList.replaceChildren(el('div', { className: 'table-wrap', tabIndex: 0, role: 'region', 'aria-labelledby': 'split-parts-title' },
    el('table', { className: 'table split-parts' },
      el('caption', { className: 'visually-hidden', text: ui('partsCaption', { name: fileBase(source!.name) }) }),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: ui('colPart') }),
        el('th', { scope: 'col', text: ui('colCues') }),
        el('th', { scope: 'col', text: ui('colRange') }),
        el('th', { scope: 'col', text: ui('colDuration') }),
        el('th', { scope: 'col' }, el('span', { className: 'visually-hidden', text: ui('colDownload') })))),
      el('tbody', {}, ...rows))));
  partsPanel.hidden = false;
}

function reset() {
  doc = null; source = null;
  points.clear();
  clearResult();
  customBox.replaceChildren();
  dropzone.clear();
  clearStatus(status);
}

syncMethod();
