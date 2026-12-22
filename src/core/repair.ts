/**
 * Raw-text repair. SRT and WebVTT are scanned line by line so that nothing is lost: blocks that cannot be
 * understood are kept verbatim and reported. Other formats are repaired at cue level after parsing.
 */
import type { Cue, OutputFormat, RepairIssue, RepairKind, RepairOptions, RepairResult } from './types';
import { createCueId } from './ids';
import { message, type MessageKey, type Params } from './messages';
import { detectFormat } from './detect';
import { parseSubtitle } from './parse';
import { serializeSubtitle } from './serialize';
import { fixMojibake } from './encoding';
import { formatTimestamp, parseTimestampLoose } from './time';
import { normalizeSrtText, vttToCueText } from './markup';
import { DEFAULT_THRESHOLDS } from './quality';
import { cloneCue } from './cues';

const SAFE: Record<RepairKind, boolean> = {
  'missing-number': true, 'duplicate-number': true, 'timing-punctuation': true, 'extra-whitespace': true,
  'duplicate-cue': true, 'unordered': true, 'broken-line-breaks': true,
  'empty-cue': false, 'malformed-timestamp': false, 'overlap': false, 'invalid-duration': false,
  'too-short': false, 'too-long': false, 'mojibake': false
};

function issue(kind: RepairKind, params: Params, at: { cueIndex?: number; line?: number }, safe = SAFE[kind]): RepairIssue {
  const i: RepairIssue = { kind, safe, message: message(`repair.${kind}` as MessageKey, params), params };
  if (at.cueIndex !== undefined) i.cueIndex = at.cueIndex;
  if (at.line !== undefined) i.line = at.line;
  return i;
}

/* ---------- raw block model ---------- */
type Style = 'srt' | 'vtt';

interface Block {
  kind: 'cue' | 'orphan' | 'verbatim';
  line: number;
  /** Blank lines before this block in the source. */
  blanks: number;
  numberRaw?: string;
  numberLine?: number;
  timingRaw?: string;
  timingLine?: number;
  start?: number;
  end?: number;
  /** Problem with the timing line as written. */
  timingIssue?: 'timing-punctuation' | 'malformed-timestamp' | 'invalid';
  settings?: string;
  /** Timing must be re-written canonically on output. */
  dirty?: boolean;
  gluedText?: boolean;
  gluedNumber?: boolean;
  text: string[];
  textLine?: number;
}

const TS = String.raw`(\d{1,9}[:.]\d{1,2}[:.]\d{1,2}(?:[,.:]\d{1,4})?|\d{1,2}[:.]\d{1,2}[,.]\d{1,3})`;
const TIMING = new RegExp(String.raw`^\s*${TS}\s*(-{1,3}>|–>|—>|=>|-{1,2} >)\s*${TS}(.*)$`);
const GLUED_NUMBER = new RegExp(String.raw`^\s*(\d{1,9})\s+(?=${TS}\s*(?:-{1,3}>|–>|—>|=>))`);
const NUMBER = /^\s*\d{1,9}\s*$/;
const blank = (s: string) => s.trim() === '';

interface ParsedTiming { start: number | null; end: number | null; issue?: Block['timingIssue']; rest: string }

function canonicalToken(tok: string, style: Style): boolean {
  return style === 'srt' ? /^\d{2,}:\d{2}:\d{2},\d{3}$/.test(tok) : /^(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}$/.test(tok);
}

function readTiming(line: string, style: Style): ParsedTiming | null {
  if (line.length > 400) return null;
  const m = TIMING.exec(line);
  if (!m) return line.includes('-->') ? { start: null, end: null, issue: 'invalid', rest: '' } : null;
  const [, a, arrow, b, rest] = m;
  const start = parseTimestampLoose(a.length > 12 ? a.slice(0, 12) : a);
  const end = parseTimestampLoose(b.length > 12 ? b.slice(0, 12) : b);
  let iss: Block['timingIssue'];
  if (start === null || end === null) iss = 'invalid';
  else {
    const punctOnly = (t: string) => /^\d{1,9}[:.]\d{1,2}[:.]\d{1,2}[,.:]\d{3}$/.test(t);
    const sides = [a, b];
    if (sides.some(t => !canonicalToken(t, style) && !punctOnly(t) && !(style === 'vtt' && /^\d{1,2}:\d{2}\.\d{3}$/.test(t)))) iss = 'malformed-timestamp';
    else if (sides.some(t => !canonicalToken(t, style)) || arrow !== '-->' || !/^\s*\S+ --> \S+/.test(line) || /^\s/.test(line)) iss = 'timing-punctuation';
  }
  return { start, end, issue: iss, rest: rest.trim() };
}

const looksLikeSettings = (rest: string) => rest.split(/\s+/).every(t => /^[A-Za-z][\w-]*:\S+$/.test(t));

function scan(text: string, style: Style): Block[] {
  const lines = text.split('\n');
  const n = lines.length;
  const blocks: Block[] = [];
  const timingAt = (j: number) => (j < n ? readTiming(lines[j], style) : null);
  const gluedAt = (j: number) => {
    const m = j < n ? GLUED_NUMBER.exec(lines[j]) : null;
    return m ? { num: m[1], rest: lines[j].slice(m[0].length) } : null;
  };
  const cueStartAt = (j: number) =>
    !!timingAt(j) || !!gluedAt(j) || (style === 'srt' && NUMBER.test(lines[j]) && !!timingAt(j + 1));
  let i = 0;
  let blanks = 0;
  while (i < n) {
    if (blank(lines[i])) { blanks++; i++; continue; }
    const b: Block = { kind: 'cue', line: i + 1, blanks, text: [] };
    blanks = 0;
    if (style === 'vtt' && (/^WEBVTT/.test(lines[i]) || /^(NOTE|STYLE|REGION)(\s|$)/.test(lines[i]))) {
      b.kind = 'verbatim';
      while (i < n && !blank(lines[i])) b.text.push(lines[i++]);
      blocks.push(b);
      continue;
    }
    let tLine = -1;
    let timingText: string | undefined;
    const glued = gluedAt(i);
    if (timingAt(i)) tLine = i;
    else if (glued) { b.numberRaw = glued.num; b.numberLine = i + 1; b.gluedNumber = true; tLine = i; timingText = glued.rest; }
    else if (timingAt(i + 1) && (style === 'vtt' || NUMBER.test(lines[i]))) { b.numberRaw = lines[i]; b.numberLine = i + 1; tLine = i + 1; }
    if (tLine < 0) {
      b.kind = 'orphan';
      while (i < n && !blank(lines[i]) && (i === b.line - 1 || !cueStartAt(i))) b.text.push(lines[i++]);
      blocks.push(b);
      continue;
    }
    const raw = timingText ?? lines[tLine];
    const t = readTiming(raw, style)!;
    b.timingRaw = raw;
    b.timingLine = tLine + 1;
    if (t.start !== null) b.start = t.start;
    if (t.end !== null) b.end = t.end;
    if (t.issue) b.timingIssue = t.issue;
    if (t.rest) {
      if (style === 'vtt' || looksLikeSettings(t.rest)) b.settings = t.rest;
      else { b.gluedText = true; b.text.push(t.rest); }
    }
    i = tLine + 1;
    b.textLine = i + 1;
    while (i < n && !blank(lines[i]) && !cueStartAt(i)) b.text.push(lines[i++]);
    blocks.push(b);
    if (i < n && !blank(lines[i])) blanks = 0; // next block starts without a blank line
  }
  return blocks;
}

const cueKey = (b: { start?: number; end?: number; text: string[] }) => `${b.start}|${b.end}|${b.text.map(l => l.trim()).join('\n')}`;
const hasText = (lines: string[]) => lines.some(l => l.trim() !== '');

/* ---------- detection ---------- */
interface Analysis { style: Style | null; format: OutputFormat | null; blocks: Block[]; issues: RepairIssue[]; loneCr: number }

function cueLevelIssues(items: { start?: number; end?: number; text: string[]; line?: number }[], issues: RepairIssue[], opts: { min: number; max: number }) {
  const seen = new Set<string>();
  let prev: { start: number; end: number } | undefined;
  items.forEach((c, k) => {
    const at = { cueIndex: k, line: c.line };
    if (c.start === undefined || c.end === undefined) return;
    const key = cueKey(c);
    if (seen.has(key) && hasText(c.text)) issues.push(issue('duplicate-cue', { cue: k + 1 }, at));
    seen.add(key);
    if (!hasText(c.text)) issues.push(issue('empty-cue', { cue: k + 1 }, at));
    const d = c.end - c.start;
    if (d <= 0) issues.push(issue('invalid-duration', { cue: k + 1 }, at));
    else if (d < opts.min) issues.push(issue('too-short', { cue: k + 1, ms: d }, at));
    else if (d > opts.max) issues.push(issue('too-long', { cue: k + 1, ms: d }, at));
    if (prev) {
      if (c.start < prev.start) issues.push(issue('unordered', { cue: k + 1 }, at));
      else if (c.start < prev.end) issues.push(issue('overlap', { cue: k + 1, ms: prev.end - c.start }, at));
    }
    if (fixMojibake(c.text.join('\n')).changed) issues.push(issue('mojibake', { cue: k + 1 }, at));
    prev = { start: c.start, end: c.end };
  });
}

function analyze(input: string, opts: { min: number; max: number }): Analysis {
  const text = String(input ?? '').replace(/^\uFEFF/, '');
  const loneCr = (text.match(/\r(?!\n)/g) ?? []).length;
  const normalized = text.replace(/\r\n?/g, '\n');
  const det = detectFormat(normalized).format;
  const style: Style | null = det === 'vtt' ? 'vtt' : det === 'srt' || det === null ? 'srt' : null;
  const issues: RepairIssue[] = [];
  if (loneCr) issues.push(issue('broken-line-breaks', { line: 1 }, { line: 1 }));
  if (!style) {
    const format: OutputFormat | null = det === 'ass' || det === 'ssa' ? 'ass' : det === 'ttml' || det === 'dfxp' ? 'ttml' : det === 'sbv' ? 'sbv' : null;
    return { style: null, format, blocks: [], issues, loneCr };
  }
  const blocks = scan(normalized, style);
  const lines = normalized.split('\n');
  // Whitespace: trailing spaces, leading spaces on structural lines, repeated/leading blank lines.
  let wsReported = 0;
  const ws = (line: number) => { if (wsReported++ < 500) issues.push(issue('extra-whitespace', { line }, { line })); };
  lines.forEach((l, k) => { if (/[ \t]+$/.test(l) && l.trim()) ws(k + 1); else if (!l.trim() && l.length) ws(k + 1); });
  blocks.forEach((b, k) => {
    if (b.blanks > 1 || (k === 0 && b.blanks > 0)) ws(b.line - 1);
    if (b.numberRaw && /^\s/.test(b.numberRaw) && !b.gluedNumber) ws(b.numberLine!);
    if (k > 0 && b.blanks === 0) issues.push(issue('broken-line-breaks', { line: b.line }, { line: b.line }));
    if (b.gluedText || b.gluedNumber) issues.push(issue('broken-line-breaks', { line: b.timingLine! }, { line: b.timingLine! }));
    if (b.kind === 'orphan') issues.push(issue('broken-line-breaks', { line: b.line }, { line: b.line }, false));
  });
  const cues = blocks.filter(b => b.kind === 'cue');
  if (style === 'srt') {
    const used = new Set<string>();
    cues.forEach((b, k) => {
      const at = { cueIndex: k, line: b.line };
      const num = b.numberRaw?.trim();
      if (num !== undefined && used.has(num)) issues.push(issue('duplicate-number', { cue: k + 1, number: num }, at));
      else if (num !== String(k + 1)) issues.push(issue('missing-number', { cue: k + 1 }, at));
      if (num !== undefined) used.add(num);
    });
  }
  cues.forEach((b, k) => {
    const line = b.timingLine!;
    const value = b.timingRaw!.trim().slice(0, 60);
    if (b.timingIssue === 'timing-punctuation') {
      issues.push(issue('timing-punctuation', { line, fixed: canonicalTiming(b, style) }, { cueIndex: k, line }));
    } else if (b.timingIssue === 'malformed-timestamp') {
      issues.push(issue('malformed-timestamp', { line, value }, { cueIndex: k, line }));
    } else if (b.timingIssue === 'invalid') {
      issues.push(issue('malformed-timestamp', { line, value }, { cueIndex: k, line }, false));
    }
  });
  cueLevelIssues(cues.map(b => ({ start: b.start, end: b.end, text: b.text, line: b.line })), issues, opts);
  return { style, format: style, blocks, issues, loneCr };
}

function canonicalTiming(b: Block, style: Style): string {
  const s = formatTimestamp(b.start ?? 0, style), e = formatTimestamp(b.end ?? 0, style);
  return `${s} --> ${e}${b.settings ? ' ' + b.settings : ''}`;
}

/** Detect issues in raw text (pre-parse problems like punctuation/numbering) and parsed cues. */
export function detectIssues(text: string): RepairIssue[] {
  const opts = { min: DEFAULT_THRESHOLDS.minDurationMs, max: DEFAULT_THRESHOLDS.maxDurationMs };
  const a = analyze(text, opts);
  if (a.style) return a.issues;
  try {
    const doc = parseSubtitle(String(text ?? ''));
    const issues = [...a.issues];
    for (const d of doc.diagnostics) {
      if (['malformed-block', 'invalid-timing', 'ass-dialogue', 'untimed-paragraph', 'invalid-time-expression'].includes(d.code)) {
        issues.push(issue('malformed-timestamp', { line: d.line ?? 0, value: String(d.params?.value ?? d.code) }, { line: d.line }, false));
      }
    }
    cueLevelIssues(doc.cues.map(c => ({ start: c.start, end: c.end, text: c.text.split('\n') })), issues, opts);
    return issues;
  } catch {
    return a.issues;
  }
}

/* ---------- repair ---------- */
interface TimedItem { start: number; end: number; text: string[]; dirty?: boolean }

/** Cue-level fixes shared by the raw and parsed paths. Returns the kinds actually applied. */
function cueFixes<T extends TimedItem>(items: T[], fix: Set<RepairKind>, opts: { min: number; max: number }, applied: Set<RepairKind>): T[] {
  let list = items;
  if (fix.has('mojibake')) {
    for (const c of list) {
      const r = fixMojibake(c.text.join('\n'));
      if (r.changed) { c.text = r.text.split('\n'); applied.add('mojibake'); }
    }
  }
  if (fix.has('duplicate-cue')) {
    const seen = new Set<string>();
    list = list.filter(c => {
      const key = cueKey(c);
      if (seen.has(key) && hasText(c.text)) { applied.add('duplicate-cue'); return false; }
      seen.add(key);
      return true;
    });
  }
  if (fix.has('empty-cue')) {
    const before = list.length;
    list = list.filter(c => hasText(c.text));
    if (list.length !== before) applied.add('empty-cue');
  }
  if (fix.has('unordered') && list.some((c, k) => k > 0 && c.start < list[k - 1].start)) {
    list = list.map((c, k) => ({ c, k })).sort((a, b) => a.c.start - b.c.start || a.k - b.k).map(x => x.c);
    applied.add('unordered');
  }
  const setEnd = (c: T, end: number, kind: RepairKind) => { if (end > c.start && end !== c.end) { c.end = end; c.dirty = true; applied.add(kind); } };
  list.forEach((c, k) => {
    const next = list[k + 1];
    const room = next && next.start > c.start ? next.start : Infinity;
    if (fix.has('invalid-duration') && c.end <= c.start) {
      if (c.end < c.start && c.start - c.end <= opts.max) {
        [c.start, c.end] = [c.end, c.start];
        c.dirty = true;
        applied.add('invalid-duration');
      } else setEnd(c, Math.min(c.start + Math.max(opts.min, 1000), room), 'invalid-duration');
    }
  });
  list.forEach((c, k) => {
    const next = list[k + 1];
    if (fix.has('overlap') && next && next.start < c.end && next.start > c.start) setEnd(c, next.start, 'overlap');
    const d = c.end - c.start;
    const room = next && next.start > c.start ? next.start : Infinity;
    if (fix.has('too-short') && d > 0 && d < opts.min) setEnd(c, Math.min(c.start + opts.min, room), 'too-short');
    if (fix.has('too-long') && d > opts.max) setEnd(c, c.start + opts.max, 'too-long');
  });
  return list;
}

function repairRaw(a: Analysis, style: Style, fix: Set<RepairKind>, opts: { min: number; max: number }, applied: Set<RepairKind>): { output: string; cues: Cue[] } {
  let blocks = a.blocks.map(b => ({ ...b, text: [...b.text] }));
  if (a.loneCr) applied.add('broken-line-breaks');
  const ws = fix.has('extra-whitespace');
  const brk = fix.has('broken-line-breaks');
  if (ws && a.issues.some(i => i.kind === 'extra-whitespace')) applied.add('extra-whitespace');
  // Structural line-break fixes.
  if (brk) {
    const merged: Block[] = [];
    for (const b of blocks) {
      if (b.gluedText || b.gluedNumber || (merged.length && b.blanks === 0)) applied.add('broken-line-breaks');
      if (b.kind === 'orphan' && merged.length && merged[merged.length - 1].kind === 'cue') {
        merged[merged.length - 1].text.push(...b.text);
        applied.add('broken-line-breaks');
        continue;
      }
      merged.push(b);
    }
    blocks = merged;
  }
  // Timing line rewrites.
  for (const b of blocks) {
    if (b.kind !== 'cue') continue;
    if (b.timingIssue === 'timing-punctuation' && fix.has('timing-punctuation')) { b.dirty = true; applied.add('timing-punctuation'); }
    if (b.timingIssue === 'malformed-timestamp' && fix.has('malformed-timestamp')) { b.dirty = true; applied.add('malformed-timestamp'); }
  }
  // Cue-level fixes operate on groups: a timed cue plus any following untimed/orphan blocks (kept attached).
  type Group = TimedItem & { head: Block; tail: Block[] };
  const lead: Block[] = [];
  const groups: Group[] = [];
  for (const b of blocks) {
    const timed = b.kind === 'cue' && b.start !== undefined && b.end !== undefined && b.timingIssue !== 'invalid'
      && !(b.timingIssue === 'malformed-timestamp' && !fix.has('malformed-timestamp'));
    if (timed) groups.push({ head: b, tail: [], start: b.start!, end: b.end!, text: b.text });
    else if (groups.length) groups[groups.length - 1].tail.push(b);
    else lead.push(b);
  }
  const fixed = cueFixes(groups, fix, opts, applied);
  const ordered: Block[] = [...lead];
  for (const g of fixed) {
    const h = g.head;
    if (g.dirty || h.start !== g.start || h.end !== g.end) h.dirty = true;
    h.start = g.start; h.end = g.end; h.text = g.text;
    ordered.push(h, ...g.tail);
  }
  const structureChanged = ['unordered', 'duplicate-cue', 'empty-cue'].some(k => applied.has(k as RepairKind))
    || (brk && a.blocks.some(b => b.kind === 'orphan'));
  const renumber = style === 'srt' && (fix.has('missing-number') || fix.has('duplicate-number'))
    && (structureChanged || a.issues.some(i => i.kind === 'missing-number' || i.kind === 'duplicate-number'));
  if (renumber) for (const k of ['missing-number', 'duplicate-number'] as const) if (fix.has(k)) applied.add(k);

  // Emit.
  const out: string[] = [];
  let num = 0;
  const cues: Cue[] = [];
  const sourcePrev = new Map<number, number>();
  a.blocks.forEach((b, k) => { if (k > 0) sourcePrev.set(b.line, a.blocks[k - 1].line); });
  const clean = (l: string) => (ws ? l.replace(/[ \t]+$/, '') : l);
  ordered.forEach((b, k) => {
    let sep: number;
    if (k === 0) sep = ws ? 0 : b.blanks;
    else {
      sep = b.blanks;
      if (sep > 1 && ws) sep = 1;
      if (sep === 0 && (brk || sourcePrev.get(b.line) !== ordered[k - 1].line)) sep = 1;
    }
    for (let q = 0; q < sep; q++) out.push('');
    if (b.kind !== 'cue') { out.push(...b.text.map(clean)); return; }
    num++;
    const keepGluedNumber = !!b.gluedNumber && !brk && !renumber;
    if (style === 'srt' && renumber) out.push(String(num));
    else if (b.numberRaw !== undefined && !keepGluedNumber) out.push(ws ? b.numberRaw.trim() : b.numberRaw);
    const canRewrite = b.timingIssue !== 'invalid' && b.start !== undefined && b.end !== undefined;
    const rewrite = canRewrite && (b.dirty || (brk && (b.gluedText || b.gluedNumber)));
    if (rewrite) {
      out.push(canonicalTiming(b, style));
      out.push(...b.text.map(clean));
    } else {
      let raw = b.timingRaw!;
      if (keepGluedNumber) raw = `${b.numberRaw} ${raw}`;
      out.push(ws ? raw.trim() : raw);
      out.push(...(b.gluedText ? b.text.slice(1) : b.text).map(clean));
    }
    pushCue(b);
  });
  function pushCue(b: Block) {
    if (b.start === undefined || b.end === undefined || b.timingIssue === 'invalid') return;
    const textRaw = b.text.join('\n');
    const cue: Cue = { id: createCueId(), start: b.start, end: b.end, text: '' };
    if (style === 'vtt') {
      const r = vttToCueText(textRaw, () => undefined);
      cue.text = r.text;
      if (r.speaker) cue.speaker = r.speaker;
      if (b.settings) cue.settings = b.settings;
      if (b.numberRaw?.trim()) cue.identifier = b.numberRaw.trim();
    } else {
      cue.text = normalizeSrtText(textRaw, () => undefined);
      if (b.numberRaw?.trim()) cue.identifier = b.numberRaw.trim();
    }
    cues.push(cue);
  }
  return { output: out.join('\n').replace(/\n*$/, '\n'), cues };
}

export function repairSubtitle(text: string, options: RepairOptions): RepairResult {
  const fix = new Set<RepairKind>(options?.fix ?? []);
  const opts = {
    min: options?.minDurationMs && options.minDurationMs > 0 ? options.minDurationMs : DEFAULT_THRESHOLDS.minDurationMs,
    max: options?.maxDurationMs && options.maxDurationMs > 0 ? options.maxDurationMs : DEFAULT_THRESHOLDS.maxDurationMs
  };
  const a = analyze(text, opts);
  const before = a.style ? a.issues : detectIssues(text);
  const applied = new Set<RepairKind>();
  let output: string;
  let cues: Cue[];
  if (a.style) {
    const r = repairRaw(a, a.style, fix, opts, applied);
    output = r.output;
    cues = r.cues;
  } else {
    const doc = parseSubtitle(String(text ?? ''));
    const skipped = doc.diagnostics.some(d => ['malformed-block', 'invalid-timing', 'ass-dialogue', 'untimed-paragraph', 'invalid-time-expression', 'more-diagnostics'].includes(d.code));
    const items = doc.cues.map(c => ({ cue: c, start: c.start, end: c.end, text: c.text.split('\n'), dirty: false }));
    if (fix.has('extra-whitespace')) {
      for (const it of items) {
        const t = it.text.map(l => l.replace(/[ \t]+$/, '').replace(/^[ \t]+/, ''));
        if (t.join('\n') !== it.text.join('\n')) { it.text = t; applied.add('extra-whitespace'); }
      }
    }
    const fixedItems = cueFixes(items, fix, opts, applied);
    cues = fixedItems.map(it => {
      const c = cloneCue(it.cue);
      c.start = it.start; c.end = it.end;
      const t = it.text.join('\n');
      if (t !== c.text) { c.text = t; if (c.ass) delete c.ass.rawText; }
      return c;
    });
    if (skipped || !a.format) {
      // Never drop content the parser could not read: keep the original text when blocks were skipped.
      output = String(text ?? '');
      applied.clear();
      cues = doc.cues;
    } else {
      output = serializeSubtitle({ ...doc, cues }, a.format);
    }
  }
  const appliedIssues = before.filter(i => applied.has(i.kind));
  const remaining = detectIssues(output);
  return { cues, output, applied: appliedIssues, remaining };
}
