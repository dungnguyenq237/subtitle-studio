/**
 * Quality checks: runs the engine's qualityReport (debounced after edits), maps issues to cue ids, renders
 * row badges (icon + text, never colour alone) and the quality panel with click-to-select issues.
 */
import { qualityReport, type Cue, type QualityIssue } from '../../core';
import { byId, el } from '../lib/dom';
import { describe, formatNumber, ui } from '../lib/i18n';
import type { Ctx } from './context';
import { icon } from './dom';
import type { EditorStore } from './store';

const LIST_CAP = 200;

export function issueLabel(issue: QualityIssue): string {
  const value = issue.value !== undefined ? formatNumber(issue.value, issue.kind === 'cps' || issue.kind === 'wpm' ? 1 : 0) : '';
  return ui(`issue.${issue.kind}`, { value });
}

const RANK = { error: 0, warning: 1, info: 2 } as const;

/** Badges for a cue: one per issue kind (most severe first, at most `max` plus a "+N" badge); "OK" when none. */
export function badgesFor(store: EditorStore, id: string, max = 2): HTMLElement[] {
  const issues = [...(store.quality.byId.get(id) ?? [])].sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  const seen = new Set<string>();
  const out: HTMLElement[] = [];
  for (const issue of issues) {
    if (seen.has(issue.kind)) continue;
    seen.add(issue.kind);
    const danger = issue.severity === 'error';
    out.push(el('span', { className: `badge ${danger ? 'badge--danger' : issue.severity === 'warning' ? 'badge--warning' : 'badge--info'}`, title: describe(issue, 'quality.') },
      icon(danger || issue.severity === 'warning' ? 'triangle-alert' : 'info', 12), issueLabel(issue)));
  }
  if (!seen.has('overlap') && store.overlaps.has(id)) {
    out.push(el('span', { className: 'badge badge--warning' }, icon('triangle-alert', 12), ui('issue.overlap', { value: '' })));
  }
  if (!out.length && store.quality.report) out.push(el('span', { className: 'badge badge--ok' }, icon('check', 12), ui('issueNone')));
  if (out.length > max) {
    const rest = out.splice(max);
    const names = rest.map(b => b.textContent ?? '').join(', ');
    out.push(el('span', { className: 'badge', title: names }, `+${rest.length}`, el('span', { className: 'visually-hidden', text: `: ${names}` })));
  }
  return out;
}

export class Quality {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private summary = byId('ed-q-summary');
  private list = byId('ed-q-list');
  private more = byId('ed-q-more');
  private failed = false;

  constructor(private ctx: Ctx) {
    this.list.addEventListener('click', e => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-id]');
      if (button) this.ctx.select(button.dataset.id!, { focus: 'list' });
    });
  }

  /** Schedule a recompute (immediately for the first run or a fresh load). */
  schedule(immediate = false): void {
    clearTimeout(this.timer);
    if (immediate) this.compute();
    else this.timer = setTimeout(() => this.compute(), 350);
  }

  private compute(): void {
    const { store } = this.ctx;
    const cues = store.cues;
    const byIdMap = new Map<string, QualityIssue[]>();
    try {
      const report = qualityReport(cues as Cue[]);
      for (const issue of report.issues) {
        const cue = cues[issue.cueIndex];
        if (!cue) continue;
        const list = byIdMap.get(cue.id);
        if (list) list.push(issue); else byIdMap.set(cue.id, [issue]);
      }
      this.failed = false;
      store.setQuality(report, byIdMap, store.version);
    } catch {
      this.failed = true;
      store.setQuality(null, byIdMap, store.version);
    }
  }

  /** Next cue (after the active one, wrapping) that has a warning or error. */
  nextIssueId(): string | null {
    const { store } = this.ctx;
    const n = store.cues.length;
    if (!n) return null;
    const start = store.activeIndex();
    for (let step = 1; step <= n; step++) {
      const cue = store.cues[(start + step + n) % n];
      const issues = store.quality.byId.get(cue.id);
      if (issues?.some(i => i.severity !== 'info') || store.overlaps.has(cue.id)) return cue.id;
    }
    return null;
  }

  render(): void {
    const { store } = this.ctx;
    const report = store.quality.report;
    if (!report) {
      this.summary.replaceChildren(el('p', { className: 'field__hint', text: this.failed ? ui('qualityUnavailable') : ui('qualityEmpty') }));
      this.list.replaceChildren();
      this.more.textContent = '';
      return;
    }
    const issues = report.issues.filter(i => store.cues[i.cueIndex]);
    const stat = (label: string, value: string) => el('div', { className: 'stat' }, el('span', { className: 'stat__label', text: label }), el('span', { className: 'stat__value', text: value }));
    this.summary.replaceChildren(el('div', { className: 'stat-grid ed-q-stats' },
      stat(ui('qCues'), formatNumber(report.totalCues)),
      stat(ui('qIssues'), formatNumber(issues.length)),
      stat(ui('qAvgCps'), formatNumber(report.averageCps, 1)),
      stat(ui('qOverlaps'), formatNumber(report.overlaps))));
    if (!issues.length) {
      this.list.replaceChildren(el('li', { className: 'ed-q-ok' }, icon('check', 16), ui('qNoIssues')));
      this.more.textContent = '';
      return;
    }
    this.list.replaceChildren(...issues.slice(0, LIST_CAP).map(issue => {
      const cue = store.cues[issue.cueIndex];
      const danger = issue.severity === 'error';
      return el('li', {}, el('button', { type: 'button', className: 'ed-q-item', dataset: { id: cue.id } },
        el('span', { className: `badge ${danger ? 'badge--danger' : issue.severity === 'warning' ? 'badge--warning' : 'badge--info'}` }, icon(issue.severity === 'info' ? 'info' : 'triangle-alert', 12), issueLabel(issue)),
        el('span', { className: 'ed-q-item__cue', text: ui('cueN', { n: issue.cueIndex + 1 }) }),
        el('span', { className: 'ed-q-item__msg', text: describe(issue, 'quality.') })));
    }));
    this.more.textContent = issues.length > LIST_CAP ? ui('qMore', { count: issues.length - LIST_CAP }) : '';
  }
}
