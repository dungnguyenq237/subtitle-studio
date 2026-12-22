/** Bilingual subtitles: align two tracks, correct pairings manually and export a combined SRT, ASS or WebVTT file. */
import '../../styles/tools/language.css';
import {
  alignCues, buildBilingual, extensionFor, mimeFor, serializeSubtitle,
  type AssStyle, type Cue, type OutputFormat, type SubtitleDocument
} from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { setStatus } from '../lib/status';
import { byId, debounce, el } from '../lib/dom';
import { formatLabel, formatNumber, t, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import type { Notice } from '../lib/notice';
import { assColour, baseName, createPager, errorMessage, hexColor, parseInput, snippet, time } from '../tools/language/common';
import { Pairing, type RowStatus, type ViewRow } from '../tools/language/pairing';
import { SAMPLE_EN, SAMPLE_VI } from '../tools/language/samples';

interface Track { input: LoadedInput; doc: SubtitleDocument }

const status = byId('status');
const tolerance = byId<HTMLInputElement>('tolerance');
const order = byId<HTMLSelectElement>('order');
const outFormat = byId<HTMLSelectElement>('out-format');
const useColors = byId<HTMLInputElement>('use-colors');
const colorsBox = byId('colors');
const colorPrimary = byId<HTMLInputElement>('color-primary');
const colorSecondary = byId<HTMLInputElement>('color-secondary');
const keepUnmatched = byId<HTMLInputElement>('keep-unmatched');
const shiftFollowing = byId<HTMLInputElement>('shift-following');
const alignPanel = byId('alignment');
const alignStats = byId('align-stats');
const alignTable = byId('align-table');
const output = createOutput(byId('result'), { status, onReset: resetAll });

const PAGE_SIZE = 100;
let primary: Track | null = null;
let secondary: Track | null = null;
let pairing: Pairing | null = null;
let page = 0;

const matchMode = (): 'time' | 'index' => (document.querySelector<HTMLInputElement>('input[name=match]:checked')?.value === 'index' ? 'index' : 'time');
const toleranceMs = (): number => {
  const n = Math.round(Number(tolerance.value));
  return Number.isFinite(n) ? Math.max(0, Math.min(10_000, n)) : 500;
};

/* ---------- preferences (non-sensitive options only) ---------- */
const savedFormat = getPref<string>('bilingual.format', 'srt');
if (['srt', 'ass', 'vtt'].includes(savedFormat)) outFormat.value = savedFormat;

/* ---------- loading ---------- */
function load(which: 'primary' | 'secondary', inputs: LoadedInput[]) {
  const input = inputs[0];
  if (!input) return;
  try {
    const track = { input, doc: parseInput(input) };
    if (which === 'primary') primary = track; else secondary = track;
    const label = which === 'primary' ? ui('primaryLabel') : ui('secondaryLabel');
    setStatus(status, 'success', ui('loadedTrack', { track: label, name: input.name, format: formatLabel(track.doc.format), count: track.doc.cues.length }));
    align(false);
  } catch (error) {
    if (which === 'primary') { primary = null; primaryZone.clear(); } else { secondary = null; secondaryZone.clear(); }
    setStatus(status, 'error', errorMessage(error));
    align(false);
  }
}

const primaryZone = bindDropzone(byId('primary'), {
  onLoad: inputs => load('primary', inputs),
  sample: () => SAMPLE_EN,
  onClear: () => { primary = null; align(false); },
  onError: message => setStatus(status, 'error', message)
});
const secondaryZone = bindDropzone(byId('secondary'), {
  onLoad: inputs => load('secondary', inputs),
  sample: () => SAMPLE_VI,
  acceptHandoff: false,
  onClear: () => { secondary = null; align(false); },
  onError: message => setStatus(status, 'error', message)
});
// Subtitle text fields may contain right-to-left scripts.
document.querySelectorAll<HTMLTextAreaElement>('.dropzone__paste textarea').forEach(area => { area.dir = 'auto'; });

/* ---------- alignment ---------- */
function align(announceReset: boolean) {
  if (!primary || !secondary) {
    pairing = null;
    alignPanel.hidden = true;
    output.clear();
    if (primary && !secondary) setStatus(status, 'info', ui('needSecondary'));
    else if (!primary && secondary) setStatus(status, 'info', ui('needPrimary'));
    return;
  }
  const hadEdits = pairing?.hasManualChanges ?? false;
  try {
    const rows = alignCues(primary.doc.cues, secondary.doc.cues, { mode: matchMode(), toleranceMs: toleranceMs() });
    pairing = new Pairing(primary.doc.cues, secondary.doc.cues, rows, keepUnmatched.checked);
  } catch (error) {
    pairing = null;
    alignPanel.hidden = true;
    output.clear();
    setStatus(status, 'error', errorMessage(error));
    return;
  }
  page = 0;
  alignPanel.hidden = false;
  renderAlignment();
  build();
  const stats = pairing.stats(toleranceMs());
  const summary = ui('alignedSummary', { pairs: stats.pairs, primary: stats.primaryOnly, secondary: stats.secondaryOnly });
  setStatus(status, stats.primaryOnly || stats.secondaryOnly ? 'warning' : 'success', announceReset && hadEdits ? `${ui('manualReset')} ${summary}` : summary);
}

const STATUS_BADGE: Record<RowStatus, string> = {
  matched: 'badge--success', offset: 'badge--warning', manual: 'badge--info', shared: 'badge--warning',
  'primary-only': 'badge--danger', 'secondary-only': 'badge--danger'
};
const statusLabel = (s: RowStatus): string => ui(`status_${s.replace('-', '_')}`);

function renderStats() {
  if (!pairing) return;
  const s = pairing.stats(toleranceMs());
  const stat = (label: string, value: number) => el('div', { className: 'stat' },
    el('span', { className: 'stat__label', text: label }), el('span', { className: 'stat__value', text: formatNumber(value) }));
  alignStats.replaceChildren(
    stat(ui('statPairs'), s.pairs),
    stat(ui('statPrimaryOnly'), s.primaryOnly),
    stat(ui('statSecondaryOnly'), s.secondaryOnly),
    stat(ui('statManual'), s.manual));
}

const pager = createPager(ui('pagerLabel'), delta => { page += delta; renderAlignment(); alignTable.querySelector<HTMLElement>('.table-wrap')?.focus(); },
  (p, total) => ui('pageOf', { page: p, pages: total }), ui('pagePrev'), ui('pageNext'));

function cueCell(cue: Cue | undefined, number: number | undefined): HTMLElement {
  if (!cue || number === undefined) return el('td', { className: 'lang-empty', text: '—' });
  return el('td', { className: 'text' },
    el('span', { className: 'lang-meta', text: `#${number + 1} · ${time(cue.start)}` }),
    el('span', { className: 'lang-text', dir: 'auto', 'data-user-content': '', text: cue.text }));
}

function rowControls(row: ViewRow): HTMLElement {
  const td = el('td', { className: 'lang-actions' });
  if (!pairing) return td;
  const p = pairing;
  if (row.kind === 'secondary' || row.kind === 'primary') {
    const id = `keep-${row.key}`;
    const box = el('input', { type: 'checkbox', id, checked: row.keep, dataset: { focusKey: `${row.key}:keep` } });
    box.addEventListener('change', () => { p.setKeep(row, box.checked); refresh(); });
    td.append(el('div', { className: 'check' }, box, el('label', { for: id, text: ui('keepOwn') })));
  }
  if (row.kind === 'secondary' || row.p === undefined || !p.secondary.length) return td;
  const pi = row.p;
  const n = pi + 1;
  const button = (text: string, label: string, key: string, onClick: () => void, disabled = false) => el('button', {
    type: 'button', className: 'btn btn--sm', text, 'aria-label': label, title: label, disabled, dataset: { focusKey: `${row.key}:${key}` },
    on: { click: onClick }
  });
  const s = row.s;
  td.append(el('div', { className: 'lang-actions__buttons' },
    button('↑', ui('shiftUp', { n }), 'up', () => { p.shift(pi, -1, shiftFollowing.checked); refresh(); }, s === 0),
    button('↓', ui('shiftDown', { n }), 'down', () => { p.shift(pi, 1, shiftFollowing.checked); refresh(); }, s === p.secondary.length - 1),
    row.kind === 'pair' ? button(ui('unpair'), ui('unpairLabel', { n }), 'unpair', () => { p.set(pi, undefined); refresh(); }) : null));
  return td;
}

function pairSelect(row: ViewRow): HTMLElement | null {
  if (!pairing || row.p === undefined || !pairing.secondary.length) return null;
  const p = pairing;
  const pi = row.p;
  const select = el('select', { className: 'select lang-select', 'aria-label': ui('pairWith', { n: pi + 1 }), dataset: { focusKey: `${row.key}:select` } },
    el('option', { value: '', text: ui('noPairing') }),
    ...p.candidates(pi).map(s => el('option', { value: String(s), text: `#${s + 1} · ${time(p.secondary[s].start)} · ${snippet(p.secondary[s].text, 40)}` })));
  select.value = row.s === undefined ? '' : String(row.s);
  select.addEventListener('change', () => { p.set(pi, select.value === '' ? undefined : Number(select.value)); refresh(); });
  return select;
}

function renderAlignment() {
  if (!pairing || !primary || !secondary) return;
  const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.focusKey;
  const rows = pairing.rows(toleranceMs());
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  page = Math.max(0, Math.min(page, pages - 1));
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const tbody = el('tbody', {}, ...visible.map(row => {
    const pc = row.p !== undefined ? primary!.doc.cues[row.p] : undefined;
    const sc = row.s !== undefined ? secondary!.doc.cues[row.s] : undefined;
    const secondaryCell = cueCell(sc, row.s);
    const select = pairSelect(row);
    if (select) secondaryCell.append(select);
    return el('tr', { dataset: { status: row.status } },
      cueCell(pc, row.p),
      secondaryCell,
      el('td', { className: 'num', text: row.deltaMs === undefined ? '—' : formatNumber(row.deltaMs) }),
      el('td', {}, el('span', { className: `badge ${STATUS_BADGE[row.status]}`, text: statusLabel(row.status) })),
      rowControls(row));
  }));
  const table = el('table', { className: 'table lang-table' },
    el('caption', { className: 'visually-hidden', text: ui('alignTitle') }),
    el('thead', {}, el('tr', {},
      el('th', { scope: 'col', text: ui('colPrimary') }),
      el('th', { scope: 'col', text: ui('colSecondary') }),
      el('th', { scope: 'col', text: ui('colDelta') }),
      el('th', { scope: 'col', text: t('cue.status') }),
      el('th', { scope: 'col', text: ui('colActions') }))),
    tbody);
  pager.update(page, pages);
  alignTable.replaceChildren(el('div', { className: 'table-wrap lang-table-wrap', tabIndex: 0, role: 'region', 'aria-label': ui('alignTitle') }, table), pager.root);
  renderStats();
  if (focusKey) alignTable.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(focusKey)}"]`)?.focus();
}

/** Re-render after a manual change and rebuild the output. */
function refresh() {
  renderAlignment();
  build();
}

/* ---------- output ---------- */
function assDocument(p: Pairing, primaryFirst: boolean, colors: { primary: string; secondary: string } | null): SubtitleDocument {
  const style = (name: string, colour: string, size: number): AssStyle => ({
    name, fontName: 'Arial', fontSize: size, primaryColour: assColour(colour), secondaryColour: '&H000000FF',
    outlineColour: '&H00000000', backColour: '&H80000000', bold: false, italic: false, outline: 3, shadow: 1,
    alignment: 2, marginL: 60, marginR: 60, marginV: 50
  });
  const cues: Cue[] = [];
  const add = (cue: Cue, styleName: string, start: number, end: number) =>
    cues.push({ id: `${styleName}-${cues.length}`, start, end, text: cue.text, style: styleName });
  for (const row of p.alignment(toleranceMs())) {
    const pc = row.primary !== undefined ? p.primary[row.primary] : undefined;
    const sc = row.secondary !== undefined ? p.secondary[row.secondary] : undefined;
    const start = pc?.start ?? sc!.start;
    const end = pc?.end ?? sc!.end;
    // Bottom-aligned ASS events stack upwards in file order, so the line shown lower is written first.
    const lines: [Cue | undefined, string][] = primaryFirst ? [[sc, 'Secondary'], [pc, 'Primary']] : [[pc, 'Primary'], [sc, 'Secondary']];
    for (const [cue, name] of lines) if (cue) add(cue, name, start, end);
  }
  return {
    format: 'ass',
    cues,
    meta: {
      title: baseName(primary?.input.name ?? 'bilingual'),
      ass: {
        scriptInfo: { Title: baseName(primary?.input.name ?? 'bilingual'), ScriptType: 'v4.00+', PlayResX: '1920', PlayResY: '1080', WrapStyle: '0', ScaledBorderAndShadow: 'yes' },
        styles: [style('Primary', colors?.primary ?? '#ffffff', 56), style('Secondary', colors?.secondary ?? '#ffffff', 50)]
      }
    },
    diagnostics: []
  };
}

function build() {
  if (!pairing || !primary || !secondary) { output.clear(); return; }
  const format = outFormat.value as OutputFormat;
  const primaryFirst = order.value !== 'secondary';
  const colors = useColors.checked ? { primary: hexColor(colorPrimary.value, '#ffffff'), secondary: hexColor(colorSecondary.value, '#ffd75e') } : null;
  try {
    let text: string;
    let count: number;
    if (format === 'ass') {
      const doc = assDocument(pairing, primaryFirst, colors);
      text = serializeSubtitle(doc, 'ass');
      count = pairing.alignment(toleranceMs()).length;
    } else {
      const cues = buildBilingual(primary.doc.cues, secondary.doc.cues, pairing.alignment(toleranceMs()), {
        primaryFirst, colors: colors && format === 'srt' ? colors : undefined
      });
      text = serializeSubtitle(cues, format);
      count = cues.length;
    }
    const stats = pairing.stats(toleranceMs());
    const notices: Notice[] = [];
    if (colors && format === 'srt') notices.push({ kind: 'info', text: ui('srtColorNote') });
    if (colors && format === 'vtt') notices.push({ kind: 'warning', text: ui('vttColorNote') });
    if (format === 'ass') notices.push({ kind: 'info', text: ui('assNote') });
    const dropped = pairing.rows(toleranceMs()).filter(r => r.kind !== 'pair' && !r.keep).length;
    if (stats.primaryOnly || stats.secondaryOnly) {
      notices.push({ kind: 'warning', title: ui('unmatchedTitle'), items: unmatchedItems(), text: dropped ? ui('droppedNote', { count: dropped }) : ui('keptNote') });
    }
    output.show({
      text,
      filename: `${baseName(primary.input.name)}.bilingual.${extensionFor(format)}`,
      mime: mimeFor(format),
      meta: [t('output.cues', { count }), formatLabel(format)],
      notices
    });
  } catch (error) {
    output.clear();
    setStatus(status, 'error', errorMessage(error));
  }
}

function unmatchedItems(): string[] {
  if (!pairing) return [];
  const rows = pairing.rows(toleranceMs());
  const list = (kind: ViewRow['kind']) => rows.filter(r => r.kind === kind).map(r => String((kind === 'primary' ? r.p! : r.s!) + 1));
  const items: string[] = [];
  const pOnly = list('primary'), sOnly = list('secondary');
  const cap = (arr: string[]) => (arr.length > 30 ? `${arr.slice(0, 30).join(', ')} … (+${arr.length - 30})` : arr.join(', '));
  if (pOnly.length) items.push(ui('unmatchedPrimary', { list: cap(pOnly) }));
  if (sOnly.length) items.push(ui('unmatchedSecondary', { list: cap(sOnly) }));
  return items;
}

function resetAll() {
  primary = null; secondary = null; pairing = null;
  primaryZone.clear(); secondaryZone.clear();
  alignPanel.hidden = true;
  setStatus(status, 'info', '');
}

/* ---------- option events ---------- */
document.querySelectorAll<HTMLInputElement>('input[name=match]').forEach(radio => radio.addEventListener('change', () => align(true)));
tolerance.addEventListener('input', debounce(() => align(true), 400));
byId('realign').addEventListener('click', () => align(true));
keepUnmatched.addEventListener('change', () => { pairing?.setKeepAll(keepUnmatched.checked); refresh(); });
useColors.addEventListener('change', () => { colorsBox.hidden = !useColors.checked; build(); });
colorPrimary.addEventListener('input', debounce(build, 200));
colorSecondary.addEventListener('input', debounce(build, 200));
order.addEventListener('change', build);
outFormat.addEventListener('change', () => { setPref('bilingual.format', outFormat.value); build(); });
