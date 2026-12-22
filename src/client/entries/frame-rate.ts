/** Frame Rate Converter: re-time cues authored at one frame rate for playback at another (t' = t × from / to). */
import '../../styles/tools/timing.css';
import { convertFrameRate, FRAME_RATES, parseFrameRate, type Cue, type FrameRate, type SubtitleDocument } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { byId, debounce } from '../lib/dom';
import { renderNotice, lossNotice, diagnosticsNotice, type Notice } from '../lib/notice';
import { setStatus, clearStatus } from '../lib/status';
import { formatLabel, t, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import {
  bindPrefSelect, errorMessage, fixed, loadDocument, outputName, renderCues, resolveFormat, setInvalid, shortClock,
  percent, signedPercent, signedSeconds
} from '../tools/timing/common';
import { compareTable, timelineCompare } from '../tools/timing/preview';
import { FRAME_RATE_SAMPLE } from '../tools/timing/samples';

type Which = 'from' | 'to';
const status = byId('fr-status');
const summary = byId('fr-summary');
const formatSelect = byId<HTMLSelectElement>('fr-format');
const preview = byId('fr-preview');
const previewTimeline = byId('fr-preview-timeline');
const previewTable = byId('fr-preview-table');
const ctl = (which: Which) => ({
  select: byId<HTMLSelectElement>(`fr-${which}`),
  custom: byId<HTMLInputElement>(`fr-${which}-custom`),
  wrap: byId(`fr-${which}-custom-wrap`)
});
const from = ctl('from');
const to = ctl('to');

let source: LoadedInput | null = null;
let doc: SubtitleDocument | null = null;

const output = createOutput(byId('fr-output'), { status, onReset: reset });
const dropzone = bindDropzone(byId('fr-source'), {
  sample: () => FRAME_RATE_SAMPLE,
  onLoad: inputs => load(inputs[0]),
  onClear: reset,
  onError: message => setStatus(status, 'error', message)
});
bindPrefSelect(formatSelect, 'timing.fr.format', () => run());

/* ---------- rate controls ---------- */
for (const [which, c] of [['from', from], ['to', to]] as const) {
  const stored = getPref<{ select?: string; custom?: string }>(`timing.fr.${which}`, {});
  if (stored.select && Array.from(c.select.options).some(o => o.value === stored.select)) c.select.value = stored.select;
  if (typeof stored.custom === 'string') c.custom.value = stored.custom;
  c.wrap.hidden = c.select.value !== 'custom';
  c.select.addEventListener('change', () => {
    c.wrap.hidden = c.select.value !== 'custom';
    save(which);
    if (!c.wrap.hidden) c.custom.focus();
    run();
  });
  c.custom.addEventListener('input', debounce(() => { save(which); run(); }, 200));
}
function save(which: Which) {
  const c = which === 'from' ? from : to;
  setPref(`timing.fr.${which}`, { select: c.select.value, custom: c.custom.value.slice(0, 20) });
}
byId('fr-swap').addEventListener('click', () => {
  [from.select.value, to.select.value] = [to.select.value, from.select.value];
  [from.custom.value, to.custom.value] = [to.custom.value, from.custom.value];
  from.wrap.hidden = from.select.value !== 'custom';
  to.wrap.hidden = to.select.value !== 'custom';
  save('from'); save('to');
  run();
  setStatus(status, 'info', ui('swapped', { from: rateLabel(readRate(from)), to: rateLabel(readRate(to)) }));
});

function readRate(c: ReturnType<typeof ctl>): FrameRate | null {
  if (c.select.value !== 'custom') {
    setInvalid(c.custom, false);
    return FRAME_RATES.find(r => r.label === c.select.value)?.rate ?? null;
  }
  let rate: FrameRate | null = null;
  try {
    const parsed = parseFrameRate(c.custom.value.trim());
    const fps = parsed.num / parsed.den;
    if (Number.isFinite(fps) && fps >= 1 && fps <= 300) rate = parsed;
  } catch { rate = null; }
  setInvalid(c.custom, rate === null);
  return rate;
}
const fpsOf = (r: FrameRate) => r.num / r.den;
function rateLabel(r: FrameRate | null): string {
  if (!r) return '?';
  const preset = FRAME_RATES.find(p => p.rate.num * r.den === r.num * p.rate.den);
  return ui('fpsOption', { fps: preset ? preset.label : fixed(fpsOf(r), 3) });
}

/* ---------- summary ---------- */
function describeChange(f: FrameRate, tr: FrameRate, before?: Cue[], after?: Cue[]): Notice[] {
  const ratio = (f.num * tr.den) / (f.den * tr.num);
  if (f.num * tr.den === tr.num * f.den) return [{ kind: 'info', title: ui('sameTitle'), text: ui('same') }];
  const ref = 5_400_000;
  const refAfter = Math.round(ref * ratio);
  const vars = { from: rateLabel(f), to: rateLabel(tr), ref: shortClock(ref), after: shortClock(refAfter), percent: signedPercent(ratio - 1, 1), amount: percent(ratio - 1, 1), ratio: fixed(ratio, 6) };
  const notes: Notice[] = [{
    kind: 'info',
    title: ui(ratio > 1 ? 'laterTitle' : 'earlierTitle', vars),
    text: ui(ratio > 1 ? 'laterText' : 'earlierText', vars)
  }];
  if (before?.length && after?.length) {
    const b = before[before.length - 1].end, a = after[after.length - 1].end;
    notes[0].items = [ui('fileLast', { before: shortClock(b), after: shortClock(a), diff: (a >= b ? '+' : '') + shortClock(a - b) })];
  }
  const fps = [fpsOf(f), fpsOf(tr)].sort((x, y) => x - y);
  if (Math.abs(fps[1] - 25) < 0.001 && fps[0] > 23.9 && fps[0] < 24.01) notes.push({ kind: 'info', title: ui('palTitle'), text: ui('palText') });
  if (Math.abs(ratio - 1) < 0.0015) notes.push({ kind: 'info', title: ui('smallTitle'), text: ui('smallText', { after: shortClock(refAfter), diff: signedSeconds(refAfter - ref) }) });
  return notes;
}

/* ---------- main ---------- */
function load(input: LoadedInput) {
  try { doc = loadDocument(input); source = input; } catch (error) {
    reset(); setStatus(status, 'error', (error as Error).message); return;
  }
  dropzone.showLoaded([input], i => [formatLabel(doc!.format), t('output.cues', { count: doc!.cues.length }), i.encoding !== 'utf-8' ? i.encoding : ''].filter(Boolean).join(' · '));
  setStatus(status, 'success', input.source === 'handoff' ? t('drop.handoff', { name: input.name }) : t('drop.loaded', { name: input.name, format: formatLabel(doc.format), count: doc.cues.length }));
  run(true);
}

function run(fresh = false) {
  const f = readRate(from), tr = readRate(to);
  if (!f || !tr) {
    summary.replaceChildren();
    if (doc) { output.clear(); preview.hidden = true; }
    setStatus(status, 'error', ui('invalidRate'));
    return;
  }
  if (!doc || !source) {
    summary.replaceChildren(...describeChange(f, tr).map(renderNotice));
    if (status.dataset.kind === 'error') clearStatus(status);
    return;
  }
  let converted: Cue[];
  try { converted = convertFrameRate(doc.cues, f, tr); } catch (error) {
    output.clear(); preview.hidden = true; setStatus(status, 'error', errorMessage(error)); return;
  }
  summary.replaceChildren(...describeChange(f, tr, doc.cues, converted).map(renderNotice));
  try {
    const format = resolveFormat(formatSelect.value, doc.format);
    const rendered = renderCues(doc, converted, format);
    output.show({
      text: rendered.text,
      filename: outputName(source.name, format),
      mime: rendered.mime,
      meta: [t('output.cues', { count: converted.length }), formatLabel(format), `${rateLabel(f)} → ${rateLabel(tr)}`],
      notices: [rendered.loss ? lossNotice(rendered.loss) : null, fresh ? diagnosticsNotice(doc.diagnostics) : null]
    });
  } catch (error) {
    output.clear(); preview.hidden = true; setStatus(status, 'error', errorMessage(error)); return;
  }
  previewTimeline.replaceChildren(...[timelineCompare(doc.cues, converted, { from: Math.max(0, converted.length - 8) })].filter((n): n is HTMLElement => n !== null));
  previewTable.replaceChildren(compareTable(doc.cues, converted, { caption: ui('previewTitle') }));
  preview.hidden = false;
  if (!fresh && status.dataset.kind === 'error') clearStatus(status);
}

function reset() {
  doc = null; source = null;
  output.clear();
  preview.hidden = true;
  previewTimeline.replaceChildren(); previewTable.replaceChildren();
  dropzone.clear();
  clearStatus(status);
  run();
}

run();
