import type { LossItem, LossReport, OutputFormat, Severity, SubtitleDocument } from './types';
import { MESSAGES, message, type MessageKey } from './messages';
import { assFeatures, hasBasicFormatting, hasFontColor } from './markup';

/** Describe what a conversion to `target` would lose. */
export function analyzeLoss(doc: SubtitleDocument, target: OutputFormat): LossReport {
  const counts = new Map<string, number>();
  const add = (code: string, n = 1) => { if (n > 0) counts.set(code, (counts.get(code) ?? 0) + n); };
  const src = doc.format;
  const cues = doc.cues;
  const toAss = target === 'ass';
  const fromAss = src === 'ass' || src === 'ssa';

  // Features already removed while parsing are lost for every target.
  for (const [code, n] of Object.entries(doc.meta.dropped ?? {})) add(code, n);

  if (target === 'txt') add('timing', cues.length);

  let ids = 0, voices = 0, settings = 0, regions = 0, formatting = 0, colors = 0, precision = 0, styled = 0;
  const assCounts = new Map<string, number>();
  const defaultStyles = new Set(['default', '*default']);
  cues.forEach((c, i) => {
    if (c.identifier && c.identifier !== String(i + 1)) ids++;
    if (c.speaker) voices++;
    if (c.settings) settings++;
    if (c.region) regions++;
    if (hasBasicFormatting(c.text)) formatting++;
    if (hasFontColor(c.text)) colors++;
    if (c.start % 10 !== 0 || c.end % 10 !== 0) precision++;
    if (c.style && !defaultStyles.has(c.style.toLowerCase())) styled++;
    if (fromAss && c.ass?.rawText && !toAss) {
      for (const f of assFeatures(c.ass.rawText)) assCounts.set(f, (assCounts.get(f) ?? 0) + 1);
    }
  });

  // Identifiers: kept by VTT and JSON; SRT renumbers; others drop them.
  if (target !== 'vtt' && target !== 'json') add('identifiers', ids);
  // Speakers: VTT voices, ASS Name, CSV/JSON columns. TXT keeps "Name:" prefixes by default.
  if (!['vtt', 'ass', 'csv', 'json', 'txt'].includes(target)) add('voices', voices);
  if (target !== 'vtt') add('positioning', settings);
  add('regions', regions);
  if (['sbv', 'txt', 'csv'].includes(target)) add('inline-formatting', formatting);
  if (!['srt', 'ass', 'ttml', 'json'].includes(target)) add('colors', colors);
  if (toAss) add('timing-precision', precision);

  const vtt = doc.meta.vtt;
  if (vtt && target !== 'vtt') {
    add('notes', vtt.notes?.length ?? 0);
    add('vtt-styles', vtt.styles?.length ?? 0);
    add('regions', vtt.regions?.length ?? 0);
  }
  const ass = doc.meta.ass;
  if (fromAss && !toAss) {
    if (ass) {
      const custom = ass.styles.filter(s => !defaultStyles.has(s.name.toLowerCase())).length;
      add('styling', Math.max(styled, custom ? custom : ass.styles.length ? 1 : 0));
      add('notes', ass.comments?.length ?? 0);
    }
    for (const [f, n] of assCounts) add(f, n);
    const effects = cues.filter(c => c.ass?.effect).length;
    add('effects', effects);
    const layered = cues.filter(c => c.ass?.marginL || c.ass?.marginR || c.ass?.marginV).length;
    add('positioning', layered);
  }

  const order = ['timing', 'styling', 'colors', 'positioning', 'regions', 'karaoke', 'effects', 'vtt-styles', 'vtt-markup',
    'voices', 'identifiers', 'notes', 'inline-formatting', 'timing-precision', 'metadata'];
  const severity = (code: string): Severity =>
    code === 'timing' ? 'warning' : ['identifiers', 'timing-precision', 'notes', 'metadata'].includes(code) ? 'info' : 'warning';
  const items: LossItem[] = [...counts.entries()]
    .sort((a, b) => (order.indexOf(a[0]) + 99) % 99 - (order.indexOf(b[0]) + 99) % 99)
    .map(([code, count]) => {
      const key = `loss.${code}` as MessageKey;
      return { code, count, severity: severity(code), message: key in MESSAGES ? message(key, { count }) : `${code} (${count})` };
    });
  return { target, items, lossless: items.length === 0 };
}
