import type { Cue, QualityIssue, QualityIssueKind, QualityReport, QualityThresholds, Severity } from './types';
import { stripMarkup } from './markup';
import { message, type MessageKey, type Params } from './messages';

export const DEFAULT_THRESHOLDS: QualityThresholds = {
  maxCps: 17, maxCpl: 42, maxLines: 2, minDurationMs: 833, maxDurationMs: 7000, minGapMs: 83, maxWpm: 200
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const len = (s: string) => Array.from(s).length;

function plain(cue: Cue): { lines: string[]; chars: number; words: number } {
  const lines = stripMarkup(cue.text).split('\n').map(l => l.trim()).filter(Boolean);
  const joined = lines.join(' ');
  return { lines, chars: len(lines.join('')), words: joined ? joined.split(/\s+/).length : 0 };
}

/** Characters per second for a cue (markup stripped, line breaks not counted). 0 when duration ≤ 0. */
export function charactersPerSecond(cue: Cue): number {
  const d = cue.end - cue.start;
  if (d <= 0) return 0;
  return r2(plain(cue).chars / (d / 1000));
}

export function qualityReport(cues: Cue[], thresholds: Partial<QualityThresholds> = {}): QualityReport {
  const t: QualityThresholds = { ...DEFAULT_THRESHOLDS };
  for (const k of Object.keys(DEFAULT_THRESHOLDS) as (keyof QualityThresholds)[]) {
    const v = thresholds[k];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) t[k] = v;
  }
  const issues: QualityIssue[] = [];
  const push = (kind: QualityIssueKind, cueIndex: number, severity: Severity, value?: number, limit?: number) => {
    const params: Params = { cue: cueIndex + 1 };
    if (value !== undefined) params.value = value;
    if (limit !== undefined) params.limit = limit;
    const issue: QualityIssue = { kind, cueIndex, severity, message: message(`quality.${kind}` as MessageKey, params), params };
    if (value !== undefined) issue.value = value;
    if (limit !== undefined) issue.limit = limit;
    issues.push(issue);
  };
  let cpsSum = 0, cpsN = 0, maxCps = 0, wpmSum = 0, wpmN = 0, maxLine = 0, maxLines = 0, overlaps = 0, empty = 0, durSum = 0;
  let longest: QualityReport['longest'], shortest: QualityReport['shortest'];
  let first = Infinity, last = -Infinity;
  cues.forEach((c, i) => {
    const d = c.end - c.start;
    durSum += d;
    first = Math.min(first, c.start);
    last = Math.max(last, c.end);
    if (!longest || d > longest.durationMs) longest = { cueIndex: i, durationMs: d };
    if (!shortest || d < shortest.durationMs) shortest = { cueIndex: i, durationMs: d };
    const p = plain(c);
    if (!p.chars) { empty++; push('empty', i, 'error'); }
    const cpl = p.lines.reduce((m, l) => Math.max(m, len(l)), 0);
    maxLine = Math.max(maxLine, cpl);
    maxLines = Math.max(maxLines, p.lines.length);
    if (p.chars && d > 0) {
      const cps = p.chars / (d / 1000);
      const wpm = p.words / (d / 60000);
      cpsSum += cps; cpsN++; maxCps = Math.max(maxCps, cps);
      wpmSum += wpm; wpmN++;
      if (cps > t.maxCps) push('cps', i, 'warning', r1(cps), t.maxCps);
      if (wpm > t.maxWpm) push('wpm', i, 'info', Math.round(wpm), t.maxWpm);
    }
    if (cpl > t.maxCpl) push('cpl', i, 'warning', cpl, t.maxCpl);
    if (p.lines.length > t.maxLines) push('lines', i, 'warning', p.lines.length, t.maxLines);
    if (d < t.minDurationMs) push('short', i, d <= 0 ? 'error' : 'warning', d, t.minDurationMs);
    if (d > t.maxDurationMs) push('long', i, 'info', d, t.maxDurationMs);
    if (i > 0) {
      const prev = cues[i - 1];
      if (c.start < prev.start) push('unordered', i, 'warning');
      else if (c.start < prev.end) { overlaps++; push('overlap', i, 'warning', prev.end - c.start); }
      else if (c.start - prev.end < t.minGapMs && c.start - prev.end > 0) push('gap', i, 'info', c.start - prev.end, t.minGapMs);
    }
  });
  const report: QualityReport = {
    totalCues: cues.length,
    totalDurationMs: cues.length ? Math.max(0, last - first) : 0,
    averageDurationMs: cues.length ? Math.round(durSum / cues.length) : 0,
    averageCps: cpsN ? r2(cpsSum / cpsN) : 0,
    maxCps: r2(maxCps),
    averageWpm: wpmN ? r2(wpmSum / wpmN) : 0,
    maxLineLength: maxLine,
    maxLinesPerCue: maxLines,
    overlaps,
    emptyCues: empty,
    issues,
    thresholds: t
  };
  if (longest) report.longest = longest;
  if (shortest) report.shortest = shortest;
  return report;
}
