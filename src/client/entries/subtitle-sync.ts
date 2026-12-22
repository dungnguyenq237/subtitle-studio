/** Subtitle Sync: shift all (or a range of) cues by a fixed offset. */
import '../../styles/tools/timing.css';
import { shiftCues, type SubtitleDocument } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { byId, debounce, $$ } from '../lib/dom';
import { renderNotice, lossNotice, diagnosticsNotice, type Notice } from '../lib/notice';
import { setStatus, clearStatus } from '../lib/status';
import { formatLabel, t, ui } from '../lib/i18n';
import {
  bindPrefRadios, bindPrefSelect, clock, countOverlaps, errorMessage, loadDocument, offsetInputValue, outputName,
  parseClock, parseOffset, renderCues, resolveFormat, seconds, setInvalid, signedSeconds, MAX_OFFSET_MS, fixed
} from '../tools/timing/common';
import { compareTable, timelineCompare } from '../tools/timing/preview';
import { SYNC_SAMPLE } from '../tools/timing/samples';

const status = byId('sync-status');
const offsetInput = byId<HTMLInputElement>('sync-offset');
const readout = byId<HTMLOutputElement>('sync-readout');
const formatSelect = byId<HTMLSelectElement>('sync-format');
const rangeBox = byId('sync-range');
const rangeHint = byId('sync-range-hint');
const fromInput = byId<HTMLInputElement>('sync-from');
const toInput = byId<HTMLInputElement>('sync-to');
const negativeNote = byId('sync-negative-note');
const preview = byId('sync-preview');
const previewTimeline = byId('sync-preview-timeline');
const previewTable = byId('sync-preview-table');
const calcCurrent = byId<HTMLInputElement>('calc-current');
const calcCorrect = byId<HTMLInputElement>('calc-correct');
const calcResult = byId<HTMLOutputElement>('calc-result');
const calcApply = byId<HTMLButtonElement>('calc-apply');
const calcFirst = byId<HTMLButtonElement>('calc-first');

let source: LoadedInput | null = null;
let doc: SubtitleDocument | null = null;
let calcOffset: number | null = null;

const output = createOutput(byId('sync-output'), { status, onReset: reset });
const dropzone = bindDropzone(byId('sync-source'), {
  sample: () => SYNC_SAMPLE,
  onLoad: inputs => load(inputs[0]),
  onClear: reset,
  onError: message => setStatus(status, 'error', message)
});

/* ---------- options ---------- */
const getStep = bindPrefRadios(document, 'sync-step', 'timing.sync.step', updateStepLabels);
const getNegative = bindPrefRadios(document, 'sync-negative', 'timing.sync.negative', () => run());
const getScope = bindPrefRadios(document, 'sync-scope', 'timing.sync.scope', () => { syncScope(); run(); });
bindPrefSelect(formatSelect, 'timing.sync.format', () => run());

function stepMs(): number { return Number(getStep()) || 500; }

function updateStepLabels() {
  const step = fixed(stepMs() / 1000, 1);
  $$('[data-step-label]').forEach(node => {
    node.textContent = node.dataset.stepLabel === '-1' ? ui('earlierBy', { step }) : ui('laterBy', { step });
  });
}

function syncScope() {
  const partial = getScope() === 'range';
  rangeBox.hidden = !partial;
  rangeHint.hidden = !partial;
}

$$<HTMLButtonElement>('[data-step]').forEach(button => button.addEventListener('click', () => {
  const current = parseOffset(offsetInput.value) ?? 0;
  const next = Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, current + Number(button.dataset.step) * stepMs()));
  offsetInput.value = offsetInputValue(next);
  run();
}));

const runSoon = debounce(() => run(), 150);
offsetInput.addEventListener('input', () => { describeOffset(); runSoon(); });
fromInput.addEventListener('input', runSoon);
toInput.addEventListener('input', runSoon);

/* ---------- offset calculator (replaces the v1 offset.js form) ---------- */
function updateCalc() {
  const current = parseClock(calcCurrent.value);
  const correct = parseClock(calcCorrect.value);
  setInvalid(calcCurrent, Boolean(calcCurrent.value.trim()) && current === null);
  setInvalid(calcCorrect, Boolean(calcCorrect.value.trim()) && correct === null);
  calcOffset = null;
  if (current === null || correct === null) {
    calcResult.textContent = calcCurrent.value.trim() && calcCorrect.value.trim() ? ui('calcInvalid') : ui('calcEmpty');
  } else if (Math.abs(correct - current) > MAX_OFFSET_MS) {
    calcResult.textContent = ui('offsetTooLarge');
  } else {
    calcOffset = correct - current;
    calcResult.textContent = calcOffset === 0 ? ui('calcNone')
      : ui(calcOffset > 0 ? 'calcLater' : 'calcEarlier', { value: seconds(calcOffset), signed: signedSeconds(calcOffset) });
  }
  calcApply.disabled = calcOffset === null;
}
calcCurrent.addEventListener('input', updateCalc);
calcCorrect.addEventListener('input', updateCalc);
calcApply.addEventListener('click', () => {
  if (calcOffset === null) return;
  offsetInput.value = offsetInputValue(calcOffset);
  run();
  setStatus(status, 'info', ui('calcApplied', { signed: signedSeconds(calcOffset) }));
  offsetInput.focus();
});
calcFirst.addEventListener('click', () => {
  if (!doc) return;
  calcCurrent.value = clock(doc.cues[0].start).replace('\u2212', '-');
  updateCalc();
  calcCorrect.focus();
});

/* ---------- main ---------- */
function describeOffset(): number | null {
  const offset = parseOffset(offsetInput.value);
  const invalid = offset === null;
  setInvalid(offsetInput, invalid);
  readout.textContent = invalid ? ui('offsetInvalid')
    : offset === 0 ? ui('noShift')
      : ui(offset > 0 ? 'shiftLater' : 'shiftEarlier', { value: seconds(offset) });
  return offset;
}

function load(input: LoadedInput) {
  try {
    doc = loadDocument(input);
    source = input;
  } catch (error) {
    reset();
    dropzone.clear();
    setStatus(status, 'error', (error as Error).message);
    return;
  }
  const n = doc.cues.length;
  fromInput.max = String(n); toInput.max = String(n);
  fromInput.value = '1'; toInput.value = String(n);
  calcFirst.disabled = false;
  dropzone.showLoaded([input], i => [formatLabel(doc!.format), t('output.cues', { count: n }), i.encoding !== 'utf-8' ? i.encoding : ''].filter(Boolean).join(' · '));
  setStatus(status, 'success', input.source === 'handoff' ? t('drop.handoff', { name: input.name }) : t('drop.loaded', { name: input.name, format: formatLabel(doc.format), count: n }));
  run(true);
}

function readRange(n: number): [number, number] | null | 'invalid' {
  if (getScope() !== 'range') return null;
  const from = Number(fromInput.value), to = Number(toInput.value);
  const ok = Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from && to <= n;
  setInvalid(fromInput, !ok); setInvalid(toInput, !ok);
  return ok ? [from - 1, to - 1] : 'invalid';
}

function run(fresh = false) {
  const offset = describeOffset();
  if (!doc || !source) return;
  const cues = doc.cues;
  const fail = (message: string) => {
    output.clear(); negativeNote.replaceChildren(); preview.hidden = true;
    setStatus(status, 'error', message);
  };
  if (offset === null) return fail(ui('offsetInvalid'));
  const range = readRange(cues.length);
  if (range === 'invalid') return fail(ui('rangeInvalid', { count: cues.length }));

  const [lo, hi] = range ?? [0, cues.length - 1];
  let before = 0;
  for (let i = lo; i <= hi; i++) if (cues[i].start + offset < 0) before++;
  const negative = getNegative() === 'drop' ? 'drop' : 'clamp';
  let result: ReturnType<typeof shiftCues>;
  try {
    result = shiftCues(cues, offset, { range: range ?? undefined, negative });
  } catch (error) { return fail(errorMessage(error)); }

  // Negative-time warning next to the option, with the count of affected cues.
  if (before) {
    const text = negative === 'drop'
      ? ui('negativeDropResult', { count: result.dropped })
      : ui('negativeClampResult', { count: result.clamped }) + (result.dropped ? ' ' + ui('negativeClampZero', { count: result.dropped }) : '');
    negativeNote.replaceChildren(renderNotice({ kind: 'warning', title: ui('negativeTitle', { count: before }), text }));
  } else negativeNote.replaceChildren();

  if (!result.cues.length) return fail(ui('allDropped'));

  const notices: (Notice | null)[] = [];
  if (range) {
    const added = countOverlaps(result.cues) - countOverlaps(cues);
    if (added > 0) notices.push({ kind: 'warning', title: ui('overlapTitle'), text: ui('overlapText', { count: added }) });
  }

  try {
    const format = resolveFormat(formatSelect.value, doc.format);
    const rendered = renderCues(doc, result.cues, format);
    notices.push(rendered.loss ? lossNotice(rendered.loss) : null);
    if (fresh) notices.push(diagnosticsNotice(doc.diagnostics));
    output.show({
      text: rendered.text,
      filename: outputName(source.name, format),
      mime: rendered.mime,
      meta: [t('output.cues', { count: result.cues.length }), formatLabel(format), offset ? signedSeconds(offset) : ui('noShiftShort')],
      notices
    });
  } catch (error) { return fail(errorMessage(error)); }

  const from = range ? Math.max(0, lo - 1) : 0;
  previewTimeline.replaceChildren(...[timelineCompare(cues, result.cues, { from: range ? lo : 0 })].filter((n): n is HTMLElement => n !== null));
  previewTable.replaceChildren(compareTable(cues, result.cues, { from: result.cues.length === cues.length ? from : 0, caption: ui('previewTitle') }));
  preview.hidden = false;
  if (!fresh) clearStatus(status);
}

function reset() {
  doc = null; source = null;
  output.clear();
  negativeNote.replaceChildren();
  preview.hidden = true;
  previewTimeline.replaceChildren(); previewTable.replaceChildren();
  calcFirst.disabled = true;
  dropzone.clear();
  clearStatus(status);
}

// Step size, scope, negative handling and format are remembered; offsets are file-specific and are not.
updateStepLabels();
syncScope();
describeOffset();
