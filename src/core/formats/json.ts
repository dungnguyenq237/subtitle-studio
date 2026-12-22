import type { Cue } from '../types';
import { createCueId } from '../ids';
import { subtitleError } from '../messages';
import { tryParseTimestamp } from '../time';
import { MAX_CUES } from '../cues';

/** Read cues from the JSON written by serializeSubtitle(…, 'json') (start/end ms, or startTime/endTime strings). */
export function cuesFromJson(text: string): Cue[] {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw subtitleError('no-cues'); }
  const list = Array.isArray(data) ? data : (data as { cues?: unknown })?.cues;
  if (!Array.isArray(list) || !list.length) throw subtitleError('no-cues');
  if (list.length > MAX_CUES) throw subtitleError('too-many-cues', { max: MAX_CUES });
  const cues: Cue[] = [];
  for (const item of list as Record<string, unknown>[]) {
    if (!item || typeof item !== 'object') continue;
    const time = (n: unknown, s: unknown) =>
      typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : typeof s === 'string' ? tryParseTimestamp(s) : null;
    const start = time(item.start, item.startTime ?? item.start);
    const end = time(item.end, item.endTime ?? item.end);
    if (start === null || end === null) continue;
    const cue: Cue = { id: createCueId(), start, end, text: typeof item.text === 'string' ? item.text.replace(/\r\n?/g, '\n') : '' };
    if (typeof item.identifier === 'string' && item.identifier) cue.identifier = item.identifier;
    if (typeof item.speaker === 'string' && item.speaker) cue.speaker = item.speaker;
    cues.push(cue);
  }
  if (!cues.length) throw subtitleError('no-cues');
  return cues;
}
