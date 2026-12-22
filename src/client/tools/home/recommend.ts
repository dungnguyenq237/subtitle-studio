/**
 * Recommended next steps for a subtitle loaded on the homepage. Pure (no DOM) so it can be unit-tested.
 * Each action points at a tool slug; labels live in src/content/home/<locale>.json under ui.action*.
 */
import type { RepairIssue, SubtitleFormat } from '../../../core';

export type ActionId =
  | 'convert' | 'edit' | 'timing' | 'quality' | 'repair' | 'encoding' | 'extract' | 'translate' | 'merge' | 'preview';

export interface Action {
  id: ActionId;
  slug: string;
  /** Message key (without "home.") for title and description. */
  title: string;
  desc: string;
  vars?: Record<string, string>;
}

export interface Recommendation {
  actions: Action[];
  /** Message key (without "home.") explaining why the first action is recommended, plus vars. */
  reason: { key: string; vars?: Record<string, string | number> };
}

export interface InputFacts {
  format: SubtitleFormat | null;
  /** False when the file could not be parsed at all. */
  parsed: boolean;
  issues: RepairIssue[];
  /** Number of cues with readability warnings. */
  warnings: number;
}

const CONVERT_TARGET: Partial<Record<SubtitleFormat, [slug: string, label: string]>> = {
  srt: ['srt-to-vtt', 'WebVTT'],
  vtt: ['vtt-to-srt', 'SRT'],
  ass: ['ass-to-srt', 'SRT'],
  ssa: ['ass-to-srt', 'SRT'],
  sbv: ['sbv-to-srt', 'SRT'],
  ttml: ['ttml-to-srt', 'SRT'],
  dfxp: ['ttml-to-srt', 'SRT']
};

function convertAction(format: SubtitleFormat | null): Action {
  const target = format ? CONVERT_TARGET[format] : undefined;
  return target
    ? { id: 'convert', slug: target[0], title: 'actionConvertTo', desc: 'actionConvertToDesc', vars: { format: target[1] } }
    : { id: 'convert', slug: 'subtitle-converter', title: 'actionConvert', desc: 'actionConvertDesc' };
}

function extractAction(format: SubtitleFormat | null): Action {
  const slug = format === 'srt' ? 'srt-to-txt' : format === 'vtt' ? 'vtt-to-txt' : 'remove-timestamps';
  return { id: 'extract', slug, title: 'actionExtract', desc: 'actionExtractDesc' };
}

const simple = (id: ActionId, slug: string, key: string): Action => ({ id, slug, title: key, desc: key + 'Desc' });

export function recommend(facts: InputFacts): Recommendation {
  const { format, parsed, issues, warnings } = facts;
  const all: Record<ActionId, Action> = {
    convert: convertAction(format),
    edit: simple('edit', 'subtitle-editor', 'actionEdit'),
    timing: simple('timing', 'subtitle-sync', 'actionTiming'),
    quality: simple('quality', 'subtitle-quality-checker', 'actionQuality'),
    repair: simple('repair', 'subtitle-repair', 'actionRepair'),
    encoding: simple('encoding', 'subtitle-encoding-fixer', 'actionEncoding'),
    extract: extractAction(format),
    translate: simple('translate', 'subtitle-translator', 'actionTranslate'),
    merge: simple('merge', 'merge-subtitles', 'actionMerge'),
    preview: simple('preview', 'subtitle-editor', 'actionPreview')
  };

  const garbled = issues.some(i => i.kind === 'mojibake');
  let order: ActionId[];
  let reason: Recommendation['reason'];

  if (!parsed) {
    order = ['repair', 'convert', 'encoding', 'edit'];
    reason = { key: 'reasonIssues', vars: { count: Math.max(1, issues.length) } };
  } else if (garbled) {
    order = ['encoding', 'repair', 'quality', 'convert', 'edit', 'timing', 'extract', 'merge', 'preview'];
    reason = { key: 'reasonEncoding' };
  } else if (format === 'txt') {
    order = ['extract', 'translate', 'convert', 'edit'];
    reason = { key: 'reasonText' };
  } else if (issues.length) {
    order = ['repair', 'quality', 'convert', 'timing', 'edit', 'extract', 'merge', 'preview'];
    reason = { key: 'reasonIssues', vars: { count: issues.length } };
  } else if (format && format !== 'srt' && CONVERT_TARGET[format]) {
    order = ['convert', 'timing', 'edit', 'quality', 'preview', 'extract', 'merge', 'repair'];
    reason = { key: 'reasonFormat' };
  } else if (warnings > 0) {
    order = ['quality', 'edit', 'timing', 'convert', 'preview', 'extract', 'merge', 'repair'];
    reason = { key: 'reasonWarnings', vars: { count: warnings } };
  } else {
    order = ['convert', 'timing', 'edit', 'quality', 'preview', 'extract', 'merge', 'repair'];
    reason = { key: 'reasonClean' };
  }
  return { actions: order.map(id => all[id]), reason };
}
