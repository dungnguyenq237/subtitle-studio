/**
 * Homepage workspace: load a subtitle, show a compact summary and recommended next steps.
 * Clicking a recommendation stashes the subtitle for the target tool (sessionStorage, this tab only).
 */
import { detectIssues, formatDuration, parseSubtitle, qualityReport, type RepairIssue, type SubtitleDocument } from '../../../core';
import { bindDropzone, type LoadedInput } from '../../lib/dropzone';
import { $, el } from '../../lib/dom';
import { describe, formatLabel, formatNumber, t } from '../../lib/i18n';
import { stashHandoff } from '../../lib/handoff';
import { setStatus, clearStatus } from '../../lib/status';
import { recommend, type Action } from './recommend';
import { demoCues, toSrt } from './demo-data';
import { demoTexts, toolLink } from './shared';

const h = (key: string, vars?: Record<string, string | number>) => t('home.' + key, vars);
const PRIMARY = 3;

export function initWorkspace(): void {
  const zone = document.getElementById('home-drop');
  const panel = document.getElementById('home-results');
  if (!zone || !panel) return;
  const results: HTMLElement = panel;
  const status = document.getElementById('home-status');

  const fileLabel = $('[data-results-file]', results)!;
  const stats = $('[data-results-stats]', results)!;
  const reason = $('[data-results-reason]', results)!;
  const primary = $('[data-results-primary]', results)!;
  const moreWrap = $('[data-results-more-wrap]', results)!;
  const more = $('[data-results-more]', results)!;

  let current: { name: string; text: string } | null = null;

  const stat = (label: string, value: string) => el('div', { className: 'stat' },
    el('span', { className: 'stat__label', text: label }),
    el('span', { className: 'stat__value', text: value }));

  function handoff(event: Event) {
    const link = event.currentTarget as HTMLAnchorElement;
    if (!current || (event instanceof MouseEvent && event.type === 'auxclick' && event.button !== 1)) return;
    if (link.dataset.handoffFailed) return; // second click: just open the tool
    if (!stashHandoff(current.name, current.text, 'home')) {
      event.preventDefault();
      link.dataset.handoffFailed = 'true';
      setStatus(status, 'warning', h('handoffFailed'));
    }
  }

  function actionLink(action: Action, isPrimary: boolean, isFirst: boolean): HTMLLIElement | null {
    const link = toolLink(action.slug);
    if (!link) return null;
    const title = h(action.title, action.vars);
    const on = { click: handoff as EventListener, auxclick: handoff as EventListener };
    if (!isPrimary) {
      return el('li', {}, el('a', { className: 'chip home-actions__chip', href: link.href, on, dataset: { action: action.id } }, link.icon(16), el('span', { text: title })));
    }
    return el('li', {}, el('a', { className: 'home-action' + (isFirst ? ' home-action--first' : ''), href: link.href, on, dataset: { action: action.id } },
      el('span', { className: 'home-action__icon' }, link.icon(20)),
      el('span', { className: 'home-action__body' },
        el('span', { className: 'home-action__title' }, el('span', { text: title }), isFirst ? el('span', { className: 'badge badge--accent', text: h('recommended') }) : null),
        el('span', { className: 'home-action__desc', text: h(action.desc, action.vars) }),
        el('span', { className: 'home-action__tool', text: link.name }))));
  }

  function show(input: LoadedInput) {
    current = { name: input.name, text: input.text };
    let doc: SubtitleDocument | null = null;
    let issues: RepairIssue[];
    let warnings = 0;
    let duration: number | null = null;
    let error = '';

    try { doc = parseSubtitle(input.text, { filename: input.name, format: input.format ?? undefined }); }
    catch (e) { error = describe(e as { code?: string; message: string }); }
    try { issues = detectIssues(input.text); } catch { issues = []; }
    const format = doc?.format ?? input.format;
    if (doc && format !== 'txt' && doc.cues.length) {
      try {
        const report = qualityReport(doc.cues);
        warnings = new Set(report.issues.filter(i => i.severity !== 'info').map(i => i.cueIndex)).size;
        duration = report.totalDurationMs;
      } catch { /* summary stays partial */ }
    }

    fileLabel.textContent = input.name;
    const none = h('statNone');
    stats.replaceChildren(
      stat(h('statFormat'), formatLabel(format)),
      stat(h('statCues'), doc ? formatNumber(doc.cues.length) : '—'),
      stat(h('statDuration'), duration !== null ? safeDuration(duration) : '—'),
      stat(h('statIssues'), issues.length ? formatNumber(issues.length) : none),
      ...(format === 'txt' ? [] : [stat(h('statWarnings'), warnings ? formatNumber(warnings) : none)])
    );

    const rec = recommend({ format, parsed: Boolean(doc), issues, warnings });
    reason.textContent = h(rec.reason.key, rec.reason.vars);
    const links = rec.actions.map((a, i) => actionLink(a, i < PRIMARY, i === 0));
    primary.replaceChildren(...links.slice(0, PRIMARY).filter((n): n is HTMLLIElement => n !== null));
    const rest = links.slice(PRIMARY).filter((n): n is HTMLLIElement => n !== null);
    more.replaceChildren(...rest);
    moreWrap.hidden = rest.length === 0;

    if (error) setStatus(status, 'error', h('parseError', { message: error }));
    else setStatus(status, 'success', h('loaded', { name: input.name }));
    results.hidden = false;
    results.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  bindDropzone(zone, {
    acceptHandoff: false,
    sample: () => ({ name: 'studio-sample.srt', text: toSrt(demoCues(demoTexts())) }),
    onLoad: inputs => { if (inputs[0]) show(inputs[0]); },
    onClear: () => { current = null; results.hidden = true; clearStatus(status); },
    onError: message => setStatus(status, 'error', message)
  });
}

function safeDuration(ms: number): string {
  try { return formatDuration(ms); } catch { return `${formatNumber(ms / 1000, 1)} s`; }
}
