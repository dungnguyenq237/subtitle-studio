/**
 * Public API of the subtitle engine — the ONLY module tools, editor and workers should import from.
 * CONTRACT: signatures below are stable. Implementations live in sibling modules.
 * Additive changes are allowed; do not change existing signatures without updating every caller.
 */
export * from './types';

/* ---------- time ---------- */
export { parseTimestamp, formatTimestamp, formatDuration, parseTimestampLoose } from './time';

/* ---------- detection, parsing, serialization ---------- */
export { detectFormat } from './detect';
export { parseSubtitle } from './parse';
export { serializeSubtitle, extensionFor, mimeFor, compatibleOutputs } from './serialize';
export { analyzeLoss } from './loss';
export { convertSubtitle } from './convert';
export { createCueId } from './ids';
export { sortCues, MAX_CUES } from './cues';
/** Read cues back from the JSON output format. */
export { cuesFromJson } from './formats/json';
/** ASS helpers: colour normalization (#RRGGBB → &H00BBGGRR) and the default style for a resolution. */
export { normalizeAssColour, defaultAssStyle } from './formats/ass';

/* ---------- text ---------- */
export { stripMarkup } from './markup';
export { cuesToPlainText, removeTimestamps } from './text';

/* ---------- encoding ---------- */
export { decodeBytes, candidateDecodings, fixMojibake, encodeUtf8, SUPPORTED_ENCODINGS } from './encoding';

/* ---------- timing ---------- */
export { shiftCues, driftTransform, applyTransform, parseFrameRate, convertFrameRate } from './timing';
import type { FrameRate } from './types';
export const FRAME_RATES: { label: string; rate: FrameRate }[] = [
  { label: '23.976', rate: { num: 24000, den: 1001 } },
  { label: '24', rate: { num: 24, den: 1 } },
  { label: '25', rate: { num: 25, den: 1 } },
  { label: '29.97', rate: { num: 30000, den: 1001 } },
  { label: '30', rate: { num: 30, den: 1 } },
  { label: '50', rate: { num: 50, den: 1 } },
  { label: '59.94', rate: { num: 60000, den: 1001 } },
  { label: '60', rate: { num: 60, den: 1 } }
];

/* ---------- structure ---------- */
export { mergeSubtitles } from './merge';
export { splitSubtitles } from './split';

/* ---------- repair & quality ---------- */
export { detectIssues, repairSubtitle } from './repair';
export { DEFAULT_THRESHOLDS, qualityReport, charactersPerSecond } from './quality';

/* ---------- bilingual & translation ---------- */
export { alignCues, buildBilingual } from './bilingual';
export { exportForTranslation, translationRows, importTranslation } from './translation';

/* ---------- files & safety ---------- */
export { csvCell, safeFilename, uniqueFilenames, replaceExtension } from './files';

/* ---------- messages ---------- */
/** English templates for every engine code (diag.*, loss.*, repair.*, quality.*). */
export { MESSAGES, interpolate as interpolateMessage } from './messages';
