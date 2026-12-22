import type { Cue, Diagnostic, Severity } from './types';
import { diagnostic, subtitleError, type Params } from './messages';

/** Hard cap on cues per document (bounded work for untrusted input). */
export const MAX_CUES = 200_000;
/** Individual diagnostics kept per code before they are summarized. */
const MAX_PER_CODE = 100;

export function cloneCue(c: Cue): Cue {
  const out: Cue = { ...c };
  if (c.ass) out.ass = { ...c.ass };
  return out;
}

/** Return a deep-cloned, start-sorted copy (stable). */
export function sortCues(cues: Cue[]): Cue[] {
  return cues.map((c, i) => ({ c, i }))
    .sort((a, b) => a.c.start - b.c.start || a.i - b.i)
    .map(x => cloneCue(x.c));
}

export class ParseContext {
  readonly diagnostics: Diagnostic[] = [];
  readonly cues: Cue[] = [];
  /** Features removed while parsing (lost for every target): loss code → affected cue count. */
  readonly dropped: Record<string, number> = {};
  private readonly counts = new Map<string, number>();

  constructor(readonly lenient: boolean) {}

  /** Record a diagnostic (never throws). */
  note(code: string, severity: Severity, params?: Params, extra?: { line?: number; cueIndex?: number }): void {
    const n = (this.counts.get(code) ?? 0) + 1;
    this.counts.set(code, n);
    if (n <= MAX_PER_CODE) this.diagnostics.push(diagnostic(code, severity, params, extra));
  }

  /** A malformed-input problem: diagnostic in lenient mode, SubtitleError in strict mode. */
  problem(code: string, params?: Params, extra?: { line?: number; cueIndex?: number }): void {
    if (!this.lenient) throw subtitleError(code, params, extra?.line);
    this.note(code, 'warning', params, extra);
  }

  drop(code: string, n = 1): void {
    this.dropped[code] = (this.dropped[code] ?? 0) + n;
  }

  add(cue: Cue): void {
    if (this.cues.length >= MAX_CUES) throw subtitleError('too-many-cues', { max: MAX_CUES });
    this.cues.push(cue);
  }

  /** Summaries for codes that exceeded the per-code limit. */
  finish(): Diagnostic[] {
    for (const [code, n] of this.counts) {
      if (n > MAX_PER_CODE) this.diagnostics.push(diagnostic('more-diagnostics', 'info', { count: n - MAX_PER_CODE, code }));
    }
    return this.diagnostics;
  }
}

/** Cue-level validation shared by every parser: durations, ordering, overlaps, empty cues. */
export function validateCues(ctx: ParseContext, lines?: number[]): void {
  const cues = ctx.cues;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    const extra = { cueIndex: i, line: lines?.[i] };
    if (c.end <= c.start) ctx.problem('non-positive-duration', { cue: i + 1 }, extra);
    if (!c.text.trim()) ctx.note('empty-cue', 'info', { cue: i + 1 }, extra);
    if (i > 0) {
      const p = cues[i - 1];
      if (c.start < p.start) ctx.note('unordered', 'warning', { cue: i + 1 }, extra);
      else if (c.start < p.end) ctx.note('overlap', 'info', { cue: i + 1 }, extra);
    }
  }
}
