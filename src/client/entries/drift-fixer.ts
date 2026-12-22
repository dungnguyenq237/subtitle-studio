/** Drift Fixer: two-point linear re-timing (scale + offset). */
import '../../styles/tools/timing.css';
import { applyTransform, driftTransform, stripMarkup, type Cue, type DriftPoints, type LinearTransform, type SubtitleDocument } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { byId, debounce, el, svgIcon } from '../lib/dom';
import { renderNotice, lossNotice, diagnosticsNotice, type Notice } from '../lib/notice';
import { setStatus, clearStatus } from '../lib/status';
import { formatLabel, t, ui } from '../lib/i18n';
import {
  bindPrefSelect, clock, errorMessage, fixed, loadDocument, outputName, parseClock, renderCues, resolveFormat,
  setInvalid, signedPercent, signedSeconds
} from '../tools/timing/common';
import { compareTable, cueOptionLabel, timelineCompare } from '../tools/timing/preview';
import { DRIFT_SAMPLE } from '../tools/timing/samples';

type Which = 'first' | 'last';
const status = byId('drift-status');
const formatSelect = byId<HTMLSelectElement>('drift-format');
const results = byId('drift-results');
const verify = byId('drift-verify');
const warnings = byId('drift-warnings');
const preview = byId('drift-preview');
const previewTimeline = byId('drift-preview-timeline');
const previewTable = byId('drift-preview-table');
const stat = {
  offset: byId('drift-stat-offset'), scale: byId('drift-stat-scale'), start: byId('drift-stat-start'), end: byId('drift-stat-end')
};
const controls = (which: Which) => ({
  cue: byId<HTMLSelectElement>(`drift-${which}-cue`),
  orig: byId<HTMLInputElement>(`drift-${which}-orig`),
  target: byId<HTMLInputElement>(`drift-${which}-target`),
  use: byId<HTMLButtonElement>(`drift-${which}-use`)
});
const first = controls('first');
const last = controls('last');

let source: LoadedInput | null = null;
let doc: SubtitleDocument | null = null;

const output = createOutput(byId('drift-output'), { status, onReset: reset });
const dropzone = bindDropzone(byId('drift-source'), {
  sample: () => DRIFT_SAMPLE,
  onLoad: inputs => load(inputs[0]),
  onClear: reset,
  onError: message => setStatus(status, 'error', message)
});
bindPrefSelect(formatSelect, 'timing.drift.format', () => run());

const asInput = (ms: number) => clock(ms).replace('\u2212', '-').replace('.', ',');
const runSoon = debounce(() => run(), 200);

function pick(which: Which, index: number, silent = false) {
  const c = which === 'first' ? first : last;
  if (!doc || !doc.cues[index]) return;
  c.cue.value = String(index);
  const previous = c.orig.value;
  c.orig.value = asInput(doc.cues[index].start);
  // Keep the desired time in step when it was still untouched (equal to the old original or empty).
  if (!c.target.value.trim() || c.target.value === previous) c.target.value = c.orig.value;
  if (!silent) run();
}

for (const [which, c] of [['first', first], ['last', last]] as const) {
  c.cue.addEventListener('change', () => { if (c.cue.value !== '') pick(which, Number(c.cue.value)); });
  c.use.addEventListener('click', () => { if (doc) { pick(which, which === 'first' ? 0 : doc.cues.length - 1); c.target.focus(); } });
  c.orig.addEventListener('input', () => { c.cue.value = ''; runSoon(); });
  c.target.addEventListener('input', runSoon);
}

function load(input: LoadedInput) {
  try { doc = loadDocument(input); source = input; } catch (error) {
    reset(); setStatus(status, 'error', (error as Error).message); return;
  }
  const cues = doc.cues;
  const options = cues.map((cue, i) => cueOptionLabel(cue, i, stripMarkup));
  for (const c of [first, last]) {
    c.cue.replaceChildren(el('option', { value: '', text: ui('pickCueEmpty') }), ...options.map((label, i) => el('option', { value: String(i), text: label })));
    c.use.disabled = false;
    c.orig.value = ''; c.target.value = '';
  }
  dropzone.showLoaded([input], i => [formatLabel(doc!.format), t('output.cues', { count: cues.length }), i.encoding !== 'utf-8' ? i.encoding : ''].filter(Boolean).join(' · '));
  pick('first', 0, true);
  pick('last', cues.length - 1, true);
  setStatus(status, 'success', (input.source === 'handoff' ? t('drop.handoff', { name: input.name }) : t('drop.loaded', { name: input.name, format: formatLabel(doc.format), count: cues.length })) + ' ' + ui('loadedNext'));
  run(true);
}

function readPoints(): DriftPoints | null {
  const values = [first.orig, first.target, last.orig, last.target].map(input => {
    const ms = parseClock(input.value);
    setInvalid(input, ms === null);
    return ms;
  });
  if (values.some(v => v === null)) return null;
  const [firstOriginal, firstTarget, lastOriginal, lastTarget] = values as number[];
  return { firstOriginal, firstTarget, lastOriginal, lastTarget };
}

/** Map points through the engine itself so the check reflects what the output will contain. */
function mapThrough(transform: LinearTransform, times: number[]): number[] {
  try {
    const probe: Cue[] = times.map((ms, i) => ({ id: `probe-${i}`, start: ms, end: ms + 1000, text: '' }));
    return applyTransform(probe, transform).map(c => c.start);
  } catch {
    return times.map(ms => Math.round(ms * transform.scale + transform.offset));
  }
}

function verifyItem(label: string, original: number, target: number, mapped: number): HTMLElement {
  const ok = mapped === target;
  return el('li', { dataset: { ok: String(ok) } }, svgIcon(ok ? 'check' : 'alert', 16),
    el('span', { text: ok
      ? ui('verifyOk', { point: label, from: clock(original), to: clock(target) })
      : ui('verifyOff', { point: label, from: clock(original), to: clock(mapped), diff: signedSeconds(mapped - target) }) }));
}

function run(fresh = false) {
  if (!doc || !source) return;
  const cues = doc.cues;
  const fail = (message: string) => {
    output.clear(); results.hidden = true; preview.hidden = true;
    warnings.replaceChildren();
    setStatus(status, 'error', message);
  };
  const points = readPoints();
  if (!points) return fail(ui('errorTime'));
  if (points.firstOriginal === points.lastOriginal) {
    setInvalid(last.orig, true);
    return fail(ui('errorEqual'));
  }
  if (points.lastOriginal < points.firstOriginal) {
    setInvalid(first.orig, true); setInvalid(last.orig, true);
    return fail(ui('errorReversed'));
  }
  if (points.lastTarget <= points.firstTarget) {
    setInvalid(first.target, true); setInvalid(last.target, true);
    return fail(ui('errorTargets'));
  }

  let transform: LinearTransform;
  let retimed: Cue[];
  try {
    transform = driftTransform(points);
    retimed = applyTransform(cues, transform);
  } catch (error) { return fail(errorMessage(error)); }

  // Cues mapped before 00:00:00: the engine moves them to zero; drop those left with no screen time.
  let clamped = 0, dropped = 0;
  const finalCues: Cue[] = [];
  retimed.forEach((cue, i) => {
    const rawStart = cues[i].start * transform.scale + transform.offset;
    const rawEnd = cues[i].end * transform.scale + transform.offset;
    if (rawEnd <= 0 || cue.end <= 0) { dropped++; return; }
    if (rawStart < 0) clamped++;
    finalCues.push(cue.start < 0 ? { ...cue, start: 0 } : cue);
  });
  if (!finalCues.length) return fail(ui('allBeforeZero'));

  // Stats
  const { scale, offset } = transform;
  stat.offset.textContent = signedSeconds(Math.round(offset));
  stat.scale.textContent = `${fixed(scale, 4)} (${signedPercent(scale - 1)})`;
  const [startAfter, endAfter] = mapThrough(transform, [cues[0].start, cues[cues.length - 1].end]);
  stat.start.textContent = signedSeconds(startAfter - cues[0].start);
  stat.end.textContent = signedSeconds(endAfter - cues[cues.length - 1].end);
  const [m1, m2] = mapThrough(transform, [points.firstOriginal, points.lastOriginal]);
  verify.replaceChildren(
    verifyItem(ui('firstLegend'), points.firstOriginal, points.firstTarget, m1),
    verifyItem(ui('lastLegend'), points.lastOriginal, points.lastTarget, m2));
  results.hidden = false;

  // Warnings
  const notes: Notice[] = [];
  const identity = points.firstOriginal === points.firstTarget && points.lastOriginal === points.lastTarget;
  if (identity) notes.push({ kind: 'info', title: ui('identityTitle'), text: ui('identity') });
  if (scale < 0.9 || scale > 1.1) notes.push({ kind: 'warning', title: ui('warnScaleTitle'), text: ui('warnScale', { scale: fixed(scale, 4), percent: signedPercent(scale - 1) }) });
  if (Math.abs(offset) > 3_600_000) notes.push({ kind: 'warning', title: ui('warnOffsetTitle'), text: ui('warnOffset', { offset: signedSeconds(Math.round(offset)) }) });
  if (points.lastOriginal - points.firstOriginal < 600_000) notes.push({ kind: 'info', title: ui('tipDistanceTitle'), text: ui('tipDistance') });
  if (!identity && Math.abs(scale - 1) < 0.00002) notes.push({ kind: 'info', title: ui('tipConstantTitle'), text: ui('tipConstant') });
  if (clamped || dropped) notes.push({ kind: 'warning', title: ui('negativeTitle'), text: ui('negativeText', { clamped, dropped }) });
  warnings.replaceChildren(...notes.map(renderNotice));

  try {
    const format = resolveFormat(formatSelect.value, doc.format);
    const rendered = renderCues(doc, finalCues, format);
    output.show({
      text: rendered.text,
      filename: outputName(source.name, format),
      mime: rendered.mime,
      meta: [t('output.cues', { count: finalCues.length }), formatLabel(format), `× ${fixed(scale, 4)}`],
      notices: [rendered.loss ? lossNotice(rendered.loss) : null, fresh ? diagnosticsNotice(doc.diagnostics) : null]
    });
  } catch (error) { return fail(errorMessage(error)); }

  previewTimeline.replaceChildren(...[timelineCompare(cues, finalCues, { from: Math.max(0, finalCues.length - 8) })].filter((n): n is HTMLElement => n !== null));
  previewTable.replaceChildren(compareTable(cues, finalCues, { caption: ui('previewTitle') }));
  preview.hidden = false;
  if (!fresh) clearStatus(status);
}

function reset() {
  doc = null; source = null;
  output.clear();
  results.hidden = true; preview.hidden = true;
  warnings.replaceChildren(); verify.replaceChildren();
  previewTimeline.replaceChildren(); previewTable.replaceChildren();
  for (const c of [first, last]) {
    c.cue.replaceChildren(el('option', { value: '', text: ui('pickCueEmpty') }));
    c.use.disabled = true;
    c.orig.value = ''; c.target.value = '';
    setInvalid(c.orig, false); setInvalid(c.target, false);
  }
  dropzone.clear();
  clearStatus(status);
}
