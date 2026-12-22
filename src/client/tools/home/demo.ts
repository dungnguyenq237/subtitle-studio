/**
 * Interactive homepage example: shift timing (shiftCues), switch output format (serializeSubtitle),
 * see readability warnings (qualityReport) and fix the fast cue. All values are computed live by the engine.
 */
import { DEFAULT_THRESHOLDS, qualityReport, serializeSubtitle, shiftCues, type Cue, type OutputFormat, type QualityIssue } from '../../../core';
import { $, $$, el } from '../../lib/dom';
import { describe, formatNumber, t } from '../../lib/i18n';
import { setStatus } from '../../lib/status';
import { DEMO_LATE_BY, DEMO_OFFSET, DEMO_SPAN, DEMO_SPEECH, demoCues } from './demo-data';
import { demoTexts } from './shared';

const h = (key: string, vars?: Record<string, string | number>) => t('home.' + key, vars);
const FIXABLE = new Set(['cps', 'wpm', 'short']);
const pct = (ms: number) => `${Math.max(0, Math.min(100, (ms / DEMO_SPAN) * 100))}%`;

/** "+0.5 s", "−1.5 s", "0 s" */
function signed(ms: number): string {
  const value = formatNumber(Math.abs(ms) / 1000, 1);
  return h('demoOffset', { value: ms === 0 ? value : (ms < 0 ? '\u2212' : '+') + value });
}

const charCount = (text: string) => text.replace(/<[^>]+>/g, '').replace(/\n/g, '').length;
const wordCount = (text: string) => text.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;

/** Extend too-fast cues so they can be read, without crossing into the next cue (keeps the minimum gap). */
function fixReadingSpeed(cues: Cue[], issues: QualityIssue[]): { cues: Cue[]; changed: number[] } {
  const th = DEFAULT_THRESHOLDS;
  const targets = new Set(issues.filter(i => FIXABLE.has(i.kind)).map(i => i.cueIndex));
  const changed: number[] = [];
  const out = cues.map((cue, i) => {
    if (!targets.has(i)) return cue;
    const needed = Math.max(charCount(cue.text) * 1000 / th.maxCps, wordCount(cue.text) * 60000 / th.maxWpm, th.minDurationMs) * 1.1;
    const limit = Math.min(cue.start + th.maxDurationMs, cues[i + 1] ? cues[i + 1].start - th.minGapMs : Infinity);
    const end = Math.round(Math.min(cue.start + needed, limit));
    if (end <= cue.end) return cue;
    changed.push(i);
    return { ...cue, end };
  });
  return { cues: out, changed };
}

function issueText(issue: QualityIssue, cues: Cue[]): string {
  const cue = issue.cueIndex + 1;
  const limit = issue.limit !== undefined ? formatNumber(issue.limit) : '';
  if (issue.value !== undefined) {
    if (issue.kind === 'cps') return h('demoIssueCps', { cue, value: formatNumber(issue.value, 1), limit });
    if (issue.kind === 'wpm') return h('demoIssueWpm', { cue, value: formatNumber(issue.value), limit });
    if (issue.kind === 'cpl') return h('demoIssueCpl', { cue, value: formatNumber(issue.value), limit });
  }
  if (issue.kind === 'short' && cues[issue.cueIndex]) {
    const c = cues[issue.cueIndex];
    return h('demoIssueShort', { cue, value: formatNumber((c.end - c.start) / 1000, 1) });
  }
  return h('demoIssueOther', { cue, message: describe(issue, 'quality.') });
}

export function initDemo(): void {
  const root = $('[data-demo]');
  if (!root) return;
  const range = $<HTMLInputElement>('#demo-offset', root)!;
  const offsetValue = $('[data-offset-value]', root)!;
  const syncStatus = $('[data-demo-sync]', root);
  const issuesList = $('[data-demo-issues]', root)!;
  const fix = $<HTMLInputElement>('#demo-fix', root)!;
  const output = $('[data-demo-output]', root)!;
  const speechTrack = $('[data-track="speech"]', root)!;
  const cueTrack = $('[data-track="cues"]', root)!;
  const timeline = $('.demo-timeline', root)!;

  const base: Cue[] = demoCues(demoTexts()).map((c, i) => ({ id: `demo-${i + 1}`, ...c }));
  const block = (start: number, end: number, className: string) => {
    const node = el('span', { className });
    node.style.insetInlineStart = pct(start);
    node.style.width = `calc(${pct(Math.max(0, end - start))} - 2px)`;
    return node;
  };
  speechTrack.replaceChildren(...DEMO_SPEECH.map(([s, e]) => block(s, e, 'demo-timeline__block demo-timeline__block--speech')));
  const cueBlocks = base.map(() => el('span', { className: 'demo-timeline__block demo-timeline__block--cue' }));
  cueTrack.replaceChildren(...cueBlocks);

  // Browsers may restore form state on back/forward navigation: start from what is checked.
  let format = ($<HTMLInputElement>('input[name="demo-format"]:checked', root)?.value ?? 'srt') as OutputFormat;

  function update() {
    const offset = Number(range.value) || 0;
    offsetValue.textContent = signed(offset);
    range.setAttribute('aria-valuetext', signed(offset));

    try {
      const before = qualityReport(base);
      const fixed = fix.checked ? fixReadingSpeed(base, before.issues) : { cues: base, changed: [] };
      const report = fix.checked ? qualityReport(fixed.cues) : before;
      const shifted = shiftCues(fixed.cues, offset, { negative: 'clamp' });

      // Timeline
      shifted.cues.forEach((cue, i) => {
        const node = cueBlocks[i];
        if (!node) return;
        node.style.insetInlineStart = pct(cue.start);
        node.style.width = `calc(${pct(Math.max(0, cue.end - cue.start))} - 2px)`;
        node.dataset.warn = String(report.issues.some(issue => issue.cueIndex === i && issue.severity !== 'info'));
        node.dataset.fixed = String(fixed.changed.includes(i));
      });

      // Sync state (relative to the dialogue)
      const lateBy = DEMO_LATE_BY + offset;
      timeline.dataset.sync = String(lateBy === 0);
      const sync = lateBy === 0 ? h('demoInSync') : h(lateBy > 0 ? 'demoLate' : 'demoEarly', { value: formatNumber(Math.abs(lateBy) / 1000, 1) });
      const clamped = shifted.clamped ? ' ' + h('demoClamped', { count: shifted.clamped }) : '';
      setStatus(syncStatus, lateBy === 0 ? 'success' : 'warning', sync + clamped);

      // Quality
      const shown = report.issues.filter(i => i.severity !== 'info');
      const items: HTMLLIElement[] = shown.map(issue => el('li', { className: 'demo__issue', dataset: { severity: issue.severity } }, issueText(issue, fixed.cues)));
      if (!shown.length) {
        const fixedNotes = fixed.changed.map(i => h('demoFixed', { cue: i + 1, seconds: formatNumber((fixed.cues[i].end - fixed.cues[i].start) / 1000, 1) }));
        items.push(...(fixedNotes.length ? fixedNotes : [h('demoQualityOk')]).map(text => el('li', { className: 'demo__issue', dataset: { severity: 'ok' } }, text)));
      }
      issuesList.replaceChildren(...items);

      output.textContent = serializeSubtitle(shifted.cues, format);
      root!.dataset.state = 'live';
    } catch {
      // Engine unavailable: keep the static sample, still move the timeline so the controls respond.
      base.forEach((cue, i) => {
        const start = Math.max(0, cue.start + offset);
        cueBlocks[i].style.insetInlineStart = pct(start);
        cueBlocks[i].style.width = `calc(${pct(Math.max(0, cue.end + offset - start))} - 2px)`;
      });
      timeline.dataset.sync = String(DEMO_LATE_BY + offset === 0);
      setStatus(syncStatus, 'info', h('demoUnavailable'));
      root!.dataset.state = 'static';
    }
  }

  range.addEventListener('input', update);
  for (const button of $$<HTMLButtonElement>('[data-nudge]', root)) {
    button.addEventListener('click', () => {
      const nudge = button.dataset.nudge;
      const next = nudge === 'reset' ? 0 : (Number(range.value) || 0) + Number(nudge);
      range.value = String(Math.max(DEMO_OFFSET.min, Math.min(DEMO_OFFSET.max, next)));
      update();
    });
  }
  for (const radio of $$<HTMLInputElement>('input[name="demo-format"]', root)) {
    radio.addEventListener('change', () => { if (radio.checked) { format = radio.value as OutputFormat; update(); } });
  }
  fix.addEventListener('change', update);
  update();
}
