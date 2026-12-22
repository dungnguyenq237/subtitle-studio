/** Subtitle Repair: detect issues, choose fixes per kind, apply with undo, diff, report and download. */
import '../../styles/tools/repair.css';
import {
  detectFormat, detectIssues, extensionFor, mimeFor, repairSubtitle, safeFilename,
  type RepairIssue, type RepairKind
} from '../../core';
import { byId, el } from '../lib/dom';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { setStatus } from '../lib/status';
import { downloadText } from '../lib/download';
import { describe, formatNumber, has, ui } from '../lib/i18n';
import { track, bucket } from '../lib/analytics';
import type { Notice } from '../lib/notice';
import { REPAIR_SAMPLE } from '../tools/repair/samples';
import { downloadJson, errorText, isoNow, numberList, splitName, writableFormat } from '../tools/repair/common';
import { renderDiff } from '../tools/repair/diff-view';

interface Step {
  text: string;
  /** Issues still present in `text`. */
  issues: RepairIssue[];
  /** Every fix applied so far (cumulative). */
  applied: RepairIssue[];
}

const status = byId('repair-status');
const panel = byId('repair-issues');
const summary = byId('repair-summary');
const clean = byId('repair-clean');
const safeGroup = byId('repair-safe');
const judgmentGroup = byId('repair-judgment');
const safeList = safeGroup.querySelector<HTMLElement>('[data-kinds]')!;
const judgmentList = judgmentGroup.querySelector<HTMLElement>('[data-kinds]')!;
const applyBtn = byId<HTMLButtonElement>('repair-apply');
const undoBtn = byId<HTMLButtonElement>('repair-undo');
const resetBtn = byId<HTMLButtonElement>('repair-reset');
const reportTxt = byId<HTMLButtonElement>('repair-report-txt');
const reportJson = byId<HTMLButtonElement>('repair-report-json');
const diffPanel = byId('repair-diff-panel');
const diffSummary = byId('repair-diff-summary');
const diffBox = byId('repair-diff');

let source: LoadedInput | null = null;
let history: Step[] = [];
let current: Step | null = null;

const output = createOutput(byId('repair-result'), { status, onReset: () => { dropzone.clear(); clearAll(); } });

const kindLabel = (kind: string) => (has(`ui.kind.${kind}`) ? ui(`kind.${kind}`) : kind);
const kindHelp = (kind: string) => (has(`ui.kindHelp.${kind}`) ? ui(`kindHelp.${kind}`) : '');

function where(issues: RepairIssue[]): string {
  const cues = issues.filter(i => i.cueIndex !== undefined).map(i => (i.cueIndex as number) + 1);
  const lines = issues.filter(i => i.cueIndex === undefined && i.line !== undefined).map(i => i.line as number);
  const parts: string[] = [];
  if (cues.length) parts.push(ui('whereCues', { list: numberList(cues) }));
  if (lines.length) parts.push(ui('whereLines', { list: numberList(lines) }));
  return parts.join(' · ');
}

interface KindGroup { kind: RepairKind; safe: boolean; issues: RepairIssue[] }

function groupIssues(issues: RepairIssue[]): KindGroup[] {
  const map = new Map<RepairKind, KindGroup>();
  for (const issue of issues) {
    const group = map.get(issue.kind) ?? { kind: issue.kind, safe: true, issues: [] };
    group.issues.push(issue);
    // A kind is only treated as automatic when every instance is marked safe by the engine.
    if (!issue.safe) group.safe = false;
    map.set(issue.kind, group);
  }
  return [...map.values()];
}

function kindItem(group: KindGroup): HTMLElement {
  const id = `repair-kind-${group.kind}`;
  const help = kindHelp(group.kind);
  const location = where(group.issues);
  const describedBy = [help ? `${id}-help` : '', location ? `${id}-where` : ''].filter(Boolean).join(' ') || undefined;
  const box = el('input', { type: 'checkbox', id, value: group.kind, checked: group.safe, 'aria-describedby': describedBy });
  box.dataset.kind = group.kind;
  return el('div', { className: `repair-kind${group.safe ? '' : ' repair-kind--judgment'}` },
    box,
    el('label', { for: id },
      el('span', { text: kindLabel(group.kind) }), ' ',
      el('span', { className: `badge ${group.safe ? 'badge--info' : 'badge--warning'}`, text: ui('issueCount', { count: formatNumber(group.issues.length) }) })),
    help ? el('p', { className: 'field__hint', id: `${id}-help`, text: help }) : null,
    location ? el('p', { className: 'repair-kind__where', id: `${id}-where`, text: location }) : null);
}

function renderIssues(issues: RepairIssue[]) {
  panel.hidden = false;
  const groups = groupIssues(issues);
  const safe = groups.filter(g => g.safe);
  const judgment = groups.filter(g => !g.safe);
  safeList.replaceChildren(...safe.map(kindItem));
  judgmentList.replaceChildren(...judgment.map(kindItem));
  safeGroup.hidden = !safe.length;
  judgmentGroup.hidden = !judgment.length;
  clean.hidden = groups.length > 0;
  applyBtn.disabled = groups.length === 0;
  summary.textContent = groups.length
    ? ui('summary', { count: formatNumber(issues.length), safe: formatNumber(safe.reduce((n, g) => n + g.issues.length, 0)), judgment: formatNumber(judgment.reduce((n, g) => n + g.issues.length, 0)) })
    : '';
}

function selectedKinds(): RepairKind[] {
  return [...panel.querySelectorAll<HTMLInputElement>('input[type=checkbox][data-kind]')].filter(b => b.checked).map(b => b.dataset.kind as RepairKind);
}

function outputName(text: string): { filename: string; mime: string } {
  const format = writableFormat(detectFormat(text, source?.name).format ?? source?.format);
  const ext = extensionFor(format);
  const base = source && source.source === 'file' ? splitName(source.name).stem : 'subtitles';
  return { filename: safeFilename(`${base}.repaired`, ext), mime: mimeFor(format) };
}

function render() {
  if (!source || !current) return;
  renderIssues(current.issues);
  undoBtn.disabled = history.length === 0;
  resetBtn.disabled = history.length === 0;
  reportTxt.disabled = reportJson.disabled = false;

  if (!current.applied.length) {
    output.clear();
    diffPanel.hidden = true;
    return;
  }
  const remainingJudgment = current.issues.filter(i => !i.safe);
  const notices: Notice[] = [{ kind: 'info', text: ui('reviewNotice') }];
  if (remainingJudgment.length) {
    const groups = groupIssues(remainingJudgment);
    notices.unshift({
      kind: 'warning', title: ui('remainingTitle'),
      items: groups.map(g => `${kindLabel(g.kind)}: ${where(g.issues) || formatNumber(g.issues.length)}`)
    });
  }
  const { filename, mime } = outputName(current.text);
  output.show({
    text: current.text, filename, mime,
    meta: [ui('appliedCount', { count: formatNumber(current.applied.length) }), ui('remainingCount', { count: formatNumber(current.issues.length) })],
    notices
  });

  const diff = renderDiff(source.text, current.text);
  diffPanel.hidden = false;
  diffSummary.textContent = diff.tooLarge ? '' : ui('diffSummary', { added: formatNumber(diff.added), removed: formatNumber(diff.removed) });
  diffBox.replaceChildren(diff.node);
}

function clearAll() {
  source = null; history = []; current = null;
  panel.hidden = true; diffPanel.hidden = true;
  safeList.replaceChildren(); judgmentList.replaceChildren();
  output.clear();
  setStatus(status, 'info', '');
}

function load(input: LoadedInput) {
  source = input;
  history = [];
  let issues: RepairIssue[];
  try { issues = detectIssues(input.text); } catch (error) { setStatus(status, 'error', errorText(error)); panel.hidden = true; return; }
  current = { text: input.text, issues, applied: [] };
  render();
  const replacement = input.text.includes('\uFFFD');
  if (!issues.length) setStatus(status, 'success', ui('statusClean', { name: input.name }));
  else setStatus(status, replacement ? 'warning' : 'info', ui('statusFound', { name: input.name, count: formatNumber(issues.length) }) + (replacement ? ' ' + ui('replacementHint') : ''));
}

applyBtn.addEventListener('click', () => {
  if (!current) return;
  const fix = selectedKinds();
  if (!fix.length) { setStatus(status, 'warning', ui('noneSelected')); return; }
  try {
    const result = repairSubtitle(current.text, { fix });
    history.push(current);
    current = { text: result.output, issues: result.remaining, applied: [...current.applied, ...result.applied] };
    render();
    setStatus(status, 'success', ui('statusApplied', { count: formatNumber(result.applied.length), remaining: formatNumber(result.remaining.length) }));
    track('subtitle_repaired', { tool: 'subtitle-repair', cues: bucket(result.cues.length) });
  } catch (error) {
    setStatus(status, 'error', errorText(error));
  }
});

undoBtn.addEventListener('click', () => {
  const previous = history.pop();
  if (!previous) return;
  current = previous;
  render();
  setStatus(status, 'info', ui('statusUndone'));
  (undoBtn.disabled ? applyBtn : undoBtn).focus();
});

resetBtn.addEventListener('click', () => {
  if (!history.length) return;
  current = history[0];
  history = [];
  render();
  setStatus(status, 'info', ui('statusReset'));
  applyBtn.focus();
});

/* ---------- report ---------- */
interface ReportGroup { kind: string; label: string; safe: boolean; count: number; cues: number[]; lines: number[]; details: string[] }

function reportGroups(issues: RepairIssue[], withDetails: boolean): ReportGroup[] {
  return groupIssues(issues).map(g => ({
    kind: g.kind,
    label: kindLabel(g.kind),
    safe: g.safe,
    count: g.issues.length,
    cues: [...new Set(g.issues.filter(i => i.cueIndex !== undefined).map(i => (i.cueIndex as number) + 1))].sort((a, b) => a - b),
    lines: [...new Set(g.issues.filter(i => i.cueIndex === undefined && i.line !== undefined).map(i => i.line as number))].sort((a, b) => a - b),
    details: withDetails ? g.issues.map(i => describe(i, 'diag.repair.')) : []
  }));
}

function reportBase() {
  const name = source?.name ?? '';
  const { stem } = splitName(name || 'subtitles');
  return safeFilename(`${stem}.repair-report`);
}

reportTxt.addEventListener('click', () => {
  if (!source || !current) return;
  const lines: string[] = [ui('reportTitle'), `${ui('reportFile')}: ${source.name}`, `${ui('reportDate')}: ${isoNow()}`, ''];
  const section = (title: string, groups: ReportGroup[], showDetails: boolean) => {
    lines.push(`${title} (${groups.reduce((n, g) => n + g.count, 0)})`);
    if (!groups.length) lines.push(`  ${ui('reportNone')}`);
    for (const g of groups) {
      const loc = [g.cues.length ? ui('whereCues', { list: g.cues.join(', ') }) : '', g.lines.length ? ui('whereLines', { list: g.lines.join(', ') }) : ''].filter(Boolean).join(' · ');
      lines.push(`  - ${g.label}${g.safe ? '' : ` [${ui('reportJudgment')}]`} × ${g.count}${loc ? ` — ${loc}` : ''}`);
      if (showDetails) for (const d of g.details.slice(0, 200)) lines.push(`      ${d}`);
    }
    lines.push('');
  };
  section(ui('reportApplied'), reportGroups(current.applied, false), false);
  section(ui('reportRemaining'), reportGroups(current.issues, true), true);
  lines.push(ui('reportNote'));
  downloadText(reportBase() + '.txt', lines.join('\n') + '\n');
  setStatus(status, 'success', ui('statusReport'));
});

reportJson.addEventListener('click', () => {
  if (!source || !current) return;
  const strip = (groups: ReportGroup[]) => groups.map(({ kind, safe, count, cues, lines }) => ({ kind, automatic: safe, count, cues, lines }));
  downloadJson(reportBase() + '.json', {
    tool: 'subtitle-repair',
    file: source.name,
    generated: isoNow(),
    applied: strip(reportGroups(current.applied, false)),
    remaining: current.issues.map(i => ({ kind: i.kind, automatic: i.safe, cue: i.cueIndex !== undefined ? i.cueIndex + 1 : null, line: i.line ?? null, message: i.message }))
  });
  setStatus(status, 'success', ui('statusReport'));
});

const dropzone = bindDropzone(byId('repair-source'), {
  onLoad: inputs => { if (inputs[0]) load(inputs[0]); },
  sample: () => REPAIR_SAMPLE,
  onClear: clearAll,
  onError: message => setStatus(status, 'error', message)
});
