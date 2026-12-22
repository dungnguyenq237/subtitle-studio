/** Subtitle Quality Checker: configurable thresholds, summary stats, clickable issue list, suggestions, exports. */
import '../../styles/tools/repair.css';
import {
  csvCell, formatDuration, formatTimestamp, parseSubtitle, qualityReport, safeFilename, stripMarkup,
  type Cue, type QualityIssue, type QualityIssueKind, type QualityReport, type QualityThresholds
} from '../../core';
import { byId, debounce, el, svgIcon } from '../lib/dom';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { setStatus } from '../lib/status';
import { downloadText } from '../lib/download';
import { describe, formatNumber, has, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import { cueTable } from '../lib/cue-table';
import { diagnosticsNotice, renderNotice } from '../lib/notice';
import { QUALITY_SAMPLE } from '../tools/repair/samples';
import { downloadJson, errorText, isoNow, splitName } from '../tools/repair/common';
import { PRESETS, THRESHOLD_KEYS, matchPreset, type PresetId } from '../tools/repair/presets';

const status = byId('quality-status');
const presetSelect = byId<HTMLSelectElement>('q-preset');
const defaultsBtn = byId<HTMLButtonElement>('q-defaults');
const summaryPanel = byId('quality-summary');
const statsBox = byId('quality-stats');
const diagnosticsBox = byId('quality-diagnostics');
const suggestionsList = byId('quality-suggestions');
const csvBtn = byId<HTMLButtonElement>('quality-csv');
const jsonBtn = byId<HTMLButtonElement>('quality-json');
const problemsPanel = byId('quality-problems');
const filterSelect = byId<HTMLSelectElement>('quality-filter');
const problemCount = byId('quality-problem-count');
const problemList = byId('quality-problem-list');
const tableBox = byId('quality-table');
const tableRange = byId('quality-range');
const prevBtn = byId<HTMLButtonElement>('quality-prev');
const nextBtn = byId<HTMLButtonElement>('quality-next');
const inputs = Object.fromEntries(THRESHOLD_KEYS.map(k => [k, byId<HTMLInputElement>(`q-${k}`)])) as Record<keyof QualityThresholds, HTMLInputElement>;

const WINDOW = 200;
const LIST_LIMIT = 300;
const VALUE_KINDS = new Set<QualityIssueKind>(['cps', 'cpl', 'lines', 'short', 'long', 'gap', 'overlap', 'wpm']);
const DURATION_KINDS = new Set<QualityIssueKind>(['short', 'long', 'gap', 'overlap']);

let source: LoadedInput | null = null;
let cues: Cue[] = [];
let report: QualityReport | null = null;
let byCue = new Map<number, QualityIssue[]>();
let windowStart = 0;
let selected = -1;

/* ---------- thresholds ---------- */
function readThresholds(): QualityThresholds {
  const out = { ...PRESETS.general };
  for (const key of THRESHOLD_KEYS) {
    const input = inputs[key];
    const value = Number(input.value);
    const valid = input.value.trim() !== '' && Number.isFinite(value) && value >= 0;
    input.setAttribute('aria-invalid', String(!valid));
    if (valid) out[key] = key === 'maxCps' ? value : Math.round(value);
  }
  return out;
}

function writeThresholds(values: QualityThresholds) {
  for (const key of THRESHOLD_KEYS) { inputs[key].value = String(values[key]); inputs[key].removeAttribute('aria-invalid'); }
  presetSelect.value = matchPreset(values);
}

function restoreThresholds() {
  const saved = getPref<Partial<QualityThresholds> | null>('quality.thresholds', null);
  const values = { ...PRESETS.general };
  if (saved && typeof saved === 'object') {
    for (const key of THRESHOLD_KEYS) if (typeof saved[key] === 'number' && Number.isFinite(saved[key]) && (saved[key] as number) >= 0) values[key] = saved[key] as number;
  }
  writeThresholds(values);
}

const recompute = debounce(() => {
  const values = readThresholds();
  presetSelect.value = matchPreset(values);
  setPref('quality.thresholds', values);
  analyse();
}, 200);

for (const key of THRESHOLD_KEYS) inputs[key].addEventListener('input', recompute);
presetSelect.addEventListener('change', () => {
  const id = presetSelect.value as PresetId | 'custom';
  if (id === 'custom') return;
  writeThresholds(PRESETS[id]);
  setPref('quality.thresholds', PRESETS[id]);
  analyse();
  setStatus(status, 'info', ui('presetApplied', { name: presetSelect.selectedOptions[0]?.textContent ?? id }));
});
defaultsBtn.addEventListener('click', () => {
  writeThresholds(PRESETS.general);
  setPref('quality.thresholds', PRESETS.general);
  analyse();
});

/* ---------- formatting ---------- */
const kindLabel = (kind: string) => (has(`ui.kind.${kind}`) ? ui(`kind.${kind}`) : kind);
const fmtValue = (kind: QualityIssueKind, value: number) => (DURATION_KINDS.has(kind) ? formatDuration(value) : formatNumber(value, kind === 'cps' ? 1 : 0));

function issueText(issue: QualityIssue): string {
  const key = `issueMsg.${issue.kind}`;
  if (!has(`ui.${key}`)) return describe(issue, 'diag.quality.');
  if (VALUE_KINDS.has(issue.kind)) {
    if (issue.value === undefined) return describe(issue, 'diag.quality.');
    return ui(key, { value: fmtValue(issue.kind, issue.value), limit: issue.limit !== undefined ? fmtValue(issue.kind, issue.limit) : '—' });
  }
  return ui(key);
}

const severityLabel = (s: string) => ui(`severity.${s}`);

/* ---------- rendering ---------- */
function stat(label: string, value: string, over = false): HTMLElement {
  return el('div', { className: `stat${over ? ' stat--over' : ''}` },
    el('span', { className: 'stat__label', text: label }),
    el('span', { className: 'stat__value', text: value }),
    over ? el('span', { className: 'stat__flag' }, svgIcon('alert', 14), ui('overGuideline')) : null);
}

function renderStats(r: QualityReport) {
  const th = r.thresholds;
  const cueRef = (x?: { cueIndex: number; durationMs: number }) => (x ? ui('cueDuration', { cue: x.cueIndex + 1, duration: formatDuration(x.durationMs) }) : '—');
  statsBox.replaceChildren(
    stat(ui('stat.totalCues'), formatNumber(r.totalCues)),
    stat(ui('stat.totalDuration'), formatDuration(r.totalDurationMs)),
    stat(ui('stat.averageDuration'), formatDuration(r.averageDurationMs)),
    stat(ui('stat.longest'), cueRef(r.longest), (r.longest?.durationMs ?? 0) > th.maxDurationMs),
    stat(ui('stat.shortest'), cueRef(r.shortest), r.shortest !== undefined && r.shortest.durationMs < th.minDurationMs),
    stat(ui('stat.averageCps'), formatNumber(r.averageCps, 1), r.averageCps > th.maxCps),
    stat(ui('stat.maxCps'), formatNumber(r.maxCps, 1), r.maxCps > th.maxCps),
    stat(ui('stat.averageWpm'), formatNumber(r.averageWpm, 0), r.averageWpm > th.maxWpm),
    stat(ui('stat.maxLineLength'), formatNumber(r.maxLineLength), r.maxLineLength > th.maxCpl),
    stat(ui('stat.maxLines'), formatNumber(r.maxLinesPerCue), r.maxLinesPerCue > th.maxLines),
    stat(ui('stat.overlaps'), formatNumber(r.overlaps), r.overlaps > 0),
    stat(ui('stat.emptyCues'), formatNumber(r.emptyCues), r.emptyCues > 0)
  );
}

function suggestions(r: QualityReport): string[] {
  const out: string[] = [];
  const texts = cues.map(c => stripMarkup(c.text));
  const count = (kind: QualityIssueKind) => new Set(r.issues.filter(i => i.kind === kind).map(i => i.cueIndex)).size;
  const speakerLabel = /^\s*(?:-\s*)?[\p{Lu}][\p{Lu}\p{Lt} .'-]{0,24}:/mu;
  const hasSpeakers = cues.some((c, i) => Boolean(c.speaker) || speakerLabel.test(texts[i]));
  const hasDashes = texts.some(t => /^\s*-\s+\S/m.test(t));
  const hasSounds = texts.some(t => /[[(][^\])\n]{2,40}[\])]|[♪♫]/u.test(t));
  if (!hasSpeakers) out.push(ui(hasDashes ? 'suggest.speakerDashes' : 'suggest.speakers'));
  if (!hasSounds) out.push(ui('suggest.sounds'));
  const fast = count('cps');
  if (r.totalCues && fast) out.push(ui('suggest.speed', { count: formatNumber(fast), percent: formatNumber((fast / r.totalCues) * 100, 0), limit: formatNumber(r.thresholds.maxCps, 1) }));
  if (count('cpl') || count('lines')) out.push(ui('suggest.lineBreaks', { cpl: r.thresholds.maxCpl, lines: r.thresholds.maxLines }));
  if (count('short')) out.push(ui('suggest.short', { count: formatNumber(count('short')) }));
  if (count('gap') || r.overlaps) out.push(ui('suggest.gaps'));
  const caps = texts.filter(t => { const letters = t.replace(/[^\p{L}]/gu, ''); return letters.length >= 20 && letters === letters.toUpperCase() && letters !== letters.toLowerCase(); }).length;
  if (caps) out.push(ui('suggest.caps', { count: formatNumber(caps) }));
  return out;
}

function renderSuggestions(r: QualityReport) {
  const items = suggestions(r);
  suggestionsList.replaceChildren(...(items.length ? items : [ui('suggest.none')]).map(text => el('li', { text })));
}

function renderFilter(r: QualityReport) {
  const previous = filterSelect.value;
  const counts = new Map<QualityIssueKind, number>();
  for (const issue of r.issues) counts.set(issue.kind, (counts.get(issue.kind) ?? 0) + 1);
  filterSelect.replaceChildren(
    el('option', { value: 'all', text: ui('filterAll', { count: formatNumber(r.issues.length) }) }),
    ...[...counts].map(([kind, n]) => el('option', { value: kind, text: `${kindLabel(kind)} (${formatNumber(n)})` })));
  filterSelect.value = counts.has(previous as QualityIssueKind) ? previous : 'all';
}

function renderProblems() {
  if (!report) return;
  const filter = filterSelect.value;
  const list = report.issues.filter(i => filter === 'all' || i.kind === filter).sort((a, b) => a.cueIndex - b.cueIndex);
  problemCount.textContent = list.length ? ui('problemCount', { count: formatNumber(list.length) }) : ui('noProblems');
  problemList.replaceChildren(...list.slice(0, LIST_LIMIT).map(issue => el('li', {},
    el('button', {
      type: 'button', className: `problem problem--${issue.severity}`,
      on: { click: () => selectCue(issue.cueIndex, true) }
    },
    svgIcon(issue.severity === 'info' ? 'info' : 'alert', 16),
    el('span', { className: 'problem__cue', text: ui('cueNumber', { cue: issue.cueIndex + 1 }) }),
    el('span', { className: 'problem__sev', text: severityLabel(issue.severity) }),
    el('span', { className: 'problem__text', text: `${kindLabel(issue.kind)}: ${issueText(issue)}` })))));
  if (list.length > LIST_LIMIT) problemList.append(el('li', { className: 'field__hint', text: ui('moreProblems', { count: formatNumber(list.length - LIST_LIMIT) }) }));
}

function renderTable() {
  const end = Math.min(cues.length, windowStart + WINDOW);
  const table = cueTable(cues.slice(windowStart, end), {
    startIndex: windowStart, limit: WINDOW, caption: ui('tableCaption'),
    extra: {
      header: ui('issuesColumn'),
      cell: (_cue, index) => {
        const issues = byCue.get(index);
        if (!issues?.length) return el('span', { className: 'badge badge--success' }, svgIcon('check', 12), ui('cueOk'));
        const kinds = [...new Set(issues.map(i => i.kind))];
        return el('span', { className: 'cue-issues' }, ...kinds.map(kind => el('span', { className: 'badge badge--warning', text: kindLabel(kind) })));
      }
    }
  });
  tableBox.replaceChildren(table);
  tableRange.textContent = cues.length ? ui('tableRange', { from: formatNumber(windowStart + 1), to: formatNumber(end), total: formatNumber(cues.length) }) : '';
  prevBtn.disabled = windowStart === 0;
  nextBtn.disabled = end >= cues.length;
  if (selected >= windowStart && selected < end) markSelected(false);
}

function markSelected(focus: boolean) {
  tableBox.querySelectorAll('tr[aria-selected]').forEach(row => row.removeAttribute('aria-selected'));
  const row = tableBox.querySelector<HTMLTableRowElement>(`tr[data-index="${selected}"]`);
  if (!row) return;
  row.setAttribute('aria-selected', 'true');
  if (focus) {
    row.tabIndex = -1;
    row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    row.focus({ preventScroll: true });
  }
}

function selectCue(index: number, focus: boolean) {
  selected = index;
  if (index < windowStart || index >= windowStart + WINDOW) {
    windowStart = Math.max(0, index - 10);
    renderTable();
  }
  markSelected(focus);
  const issues = byCue.get(index) ?? [];
  const cue = cues[index];
  if (cue) setStatus(status, 'info', ui('selectedCue', { cue: index + 1, start: formatTimestamp(cue.start, 'srt'), count: formatNumber(issues.length) }));
}

prevBtn.addEventListener('click', () => { windowStart = Math.max(0, windowStart - WINDOW); renderTable(); });
nextBtn.addEventListener('click', () => { windowStart = Math.min(Math.max(0, cues.length - 1), windowStart + WINDOW); renderTable(); });
filterSelect.addEventListener('change', renderProblems);

function analyse() {
  if (!source) return;
  try {
    report = qualityReport(cues, readThresholds());
  } catch (error) {
    setStatus(status, 'error', errorText(error));
    return;
  }
  byCue = new Map();
  for (const issue of report.issues) {
    const list = byCue.get(issue.cueIndex) ?? [];
    list.push(issue);
    byCue.set(issue.cueIndex, list);
  }
  summaryPanel.hidden = false;
  problemsPanel.hidden = false;
  renderStats(report);
  renderSuggestions(report);
  renderFilter(report);
  renderProblems();
  renderTable();
  csvBtn.disabled = jsonBtn.disabled = false;
  const flagged = byCue.size;
  setStatus(status, flagged ? 'warning' : 'success', flagged
    ? ui('statusIssues', { count: formatNumber(report.issues.length), cues: formatNumber(flagged), total: formatNumber(report.totalCues) })
    : ui('statusClean', { total: formatNumber(report.totalCues) }));
}

function load(input: LoadedInput) {
  try {
    const doc = parseSubtitle(input.text, { filename: input.name });
    if (!doc.cues.length) { setStatus(status, 'error', ui('noCues')); return; }
    source = input;
    cues = doc.cues;
    windowStart = 0;
    selected = -1;
    const notice = diagnosticsNotice(doc.diagnostics, ui('parseWarnings'));
    diagnosticsBox.replaceChildren(...(notice ? [renderNotice(notice)] : []));
    analyse();
  } catch (error) {
    setStatus(status, 'error', errorText(error));
  }
}

function clearAll() {
  source = null; cues = []; report = null; byCue = new Map();
  summaryPanel.hidden = true; problemsPanel.hidden = true;
  csvBtn.disabled = jsonBtn.disabled = true;
  diagnosticsBox.replaceChildren();
  setStatus(status, 'info', '');
}

/* ---------- export ---------- */
function exportRows() {
  if (!report) return [];
  return [...report.issues].sort((a, b) => a.cueIndex - b.cueIndex).map(issue => {
    const cue = cues[issue.cueIndex];
    return {
      cue: issue.cueIndex + 1,
      start: cue ? formatTimestamp(cue.start, 'srt') : '',
      end: cue ? formatTimestamp(cue.end, 'srt') : '',
      durationMs: cue ? cue.end - cue.start : null,
      kind: issue.kind,
      severity: issue.severity,
      value: issue.value ?? null,
      limit: issue.limit ?? null,
      message: issueText(issue)
    };
  });
}

const reportName = (ext: string) => safeFilename(`${splitName(source?.name ?? 'subtitles').stem}.quality-report`, ext);

csvBtn.addEventListener('click', () => {
  if (!report) return;
  const header = ui('csvColumns').split(',').map(h => csvCell(h.trim()));
  const rows = exportRows().map(r => [r.cue, r.start, r.end, r.durationMs ?? '', r.kind, r.severity, r.value ?? '', r.limit ?? '', r.message].map(v => csvCell(String(v))).join(','));
  downloadText(reportName('csv'), [header.join(','), ...rows].join('\r\n') + '\r\n', 'text/csv', { bom: true });
  setStatus(status, 'success', ui('statusExported'));
});

jsonBtn.addEventListener('click', () => {
  if (!report) return;
  const { issues: _issues, ...summary } = report;
  downloadJson(reportName('json'), { tool: 'subtitle-quality-checker', file: source?.name ?? '', generated: isoNow(), summary, issues: exportRows() });
  setStatus(status, 'success', ui('statusExported'));
});

restoreThresholds();
bindDropzone(byId('quality-source'), {
  onLoad: list => { if (list[0]) load(list[0]); },
  sample: () => QUALITY_SAMPLE,
  onClear: clearAll,
  onError: message => setStatus(status, 'error', message)
});
