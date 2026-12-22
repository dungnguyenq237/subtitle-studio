/**
 * Public API of the subtitle engine — the ONLY module tools, editor and workers should import from.
 * CONTRACT: signatures below are stable. Implementations live in sibling modules (engine owner).
 * Additive changes are allowed; do not change existing signatures without updating every caller.
 */
import type {
  Cue, SubtitleDocument, SubtitleFormat, OutputFormat, DetectResult, ParseOptions, SerializeOptions,
  LossReport, ConvertResult, FrameRate, DriftPoints, LinearTransform, MergeInput, MergeMode, MergeConflict,
  SplitSpec, RepairIssue, RepairOptions, RepairResult, QualityThresholds, QualityReport, AlignmentRow,
  BilingualOptions, EncodingName, DecodeResult, DecodeCandidate, TextExtractOptions, TranslationRow,
  TranslationImportResult
} from './types';

export * from './types';

const todo = (name: string): never => { throw new Error(`core.${name} not implemented yet`); };

/* ---------- time ---------- */
/** Parse "01:02:03,456", "02:03.456", "0:01:02.45" (ASS centiseconds), "0:00:01.000" (SBV). Throws SubtitleError('invalid-timestamp'). */
export function parseTimestamp(_value: string): number { return todo('parseTimestamp'); }
/** Format ms for a target syntax. srt=00:00:01,000 vtt=00:00:01.000 ass=0:00:01.00 sbv=0:00:01.000 ttml=00:00:01.000 */
export function formatTimestamp(_ms: number, _style: 'srt' | 'vtt' | 'ass' | 'sbv' | 'ttml'): string { return todo('formatTimestamp'); }
/** Human duration, e.g. "1:02:03.4" or "4.2 s" */
export function formatDuration(_ms: number): string { return todo('formatDuration'); }

/* ---------- detection, parsing, serialization ---------- */
export function detectFormat(_text: string, _filename?: string): DetectResult { return todo('detectFormat'); }
/** Parse any supported format. Throws SubtitleError on unrecoverable input; non-fatal issues go to diagnostics. */
export function parseSubtitle(_text: string, _options?: ParseOptions): SubtitleDocument { return todo('parseSubtitle'); }
/** Serialize a document (or bare cues) to any output format. Never throws on valid cues. */
export function serializeSubtitle(_doc: SubtitleDocument | Cue[], _format: OutputFormat, _options?: SerializeOptions): string { return todo('serializeSubtitle'); }
/** Describe what a conversion to `target` would lose (styling, positioning, identifiers, voices, notes…). */
export function analyzeLoss(_doc: SubtitleDocument, _target: OutputFormat): LossReport { return todo('analyzeLoss'); }
/** parse + analyzeLoss + serialize. */
export function convertSubtitle(_text: string, _target: OutputFormat, _options?: ParseOptions & SerializeOptions): ConvertResult { return todo('convertSubtitle'); }
/** File extension for an output format ('vtt' for vtt, 'txt' for txt, 'ttml' for ttml…). */
export function extensionFor(_format: OutputFormat): string { return todo('extensionFor'); }
/** MIME type for an output format. */
export function mimeFor(_format: OutputFormat): string { return todo('mimeFor'); }
/** Which output formats are sensible for a given input format (capability matrix). */
export function compatibleOutputs(_from: SubtitleFormat): OutputFormat[] { return todo('compatibleOutputs'); }
/** Generate a fresh unique cue id. */
export function createCueId(): string { return todo('createCueId'); }
/** Return a deep-cloned, start-sorted copy (stable). */
export function sortCues(_cues: Cue[]): Cue[] { return todo('sortCues'); }

/* ---------- text ---------- */
/** Remove <i>/<b>/<u> and any other tags/override blocks, returning plain text. */
export function stripMarkup(_text: string): string { return todo('stripMarkup'); }
/** Transcript text from cues. */
export function cuesToPlainText(_cues: Cue[], _options?: TextExtractOptions): string { return todo('cuesToPlainText'); }
/**
 * Remove timestamps and sequence numbers from subtitle files OR plain transcripts that contain timestamps
 * like "[00:01:02]" or "00:01 Speaker:". Must not remove unrelated numbers inside dialogue.
 */
export function removeTimestamps(_text: string, _options?: { keepBlankLines?: boolean; stripFormatting?: boolean }): string { return todo('removeTimestamps'); }

/* ---------- encoding ---------- */
/** Decode bytes. 'auto' uses BOM, then strict UTF-8, then heuristics. */
export function decodeBytes(_bytes: Uint8Array, _encoding?: EncodingName | 'auto'): DecodeResult { return todo('decodeBytes'); }
/** Plausible decodings ranked by score (for the encoding fixer preview). */
export function candidateDecodings(_bytes: Uint8Array, _encodings?: EncodingName[]): DecodeCandidate[] { return todo('candidateDecodings'); }
/** Repair UTF-8 text that was mis-decoded as windows-1252/latin-1 ("Tiáº¿ng" → "Tiếng"). */
export function fixMojibake(_text: string): { text: string; changed: boolean; fixes: number } { return todo('fixMojibake'); }
/** UTF-8 bytes with optional BOM. */
export function encodeUtf8(_text: string, _bom?: boolean): Uint8Array { return todo('encodeUtf8'); }
export const SUPPORTED_ENCODINGS: EncodingName[] = [
  'utf-8', 'utf-16le', 'utf-16be', 'windows-1252', 'windows-1258', 'iso-8859-1', 'windows-1250', 'windows-1251',
  'shift_jis', 'gb18030', 'big5', 'euc-kr'
];

/* ---------- timing ---------- */
/** Shift cues by offsetMs. `range` = inclusive zero-based cue index range. Cues pushed below 0 are clamped or rejected per `negative`. */
export function shiftCues(_cues: Cue[], _offsetMs: number, _options?: { range?: [number, number]; negative?: 'clamp' | 'drop' | 'error' }): { cues: Cue[]; clamped: number; dropped: number } { return todo('shiftCues'); }
/** Compute the linear map from two reference points. Throws SubtitleError('invalid-drift-points') when degenerate. */
export function driftTransform(_points: DriftPoints): LinearTransform { return todo('driftTransform'); }
export function applyTransform(_cues: Cue[], _transform: LinearTransform): Cue[] { return todo('applyTransform'); }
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
/** Parse "23.976", "24000/1001", "25" into an exact rational (common NTSC decimals map to /1001). */
export function parseFrameRate(_value: string): FrameRate { return todo('parseFrameRate'); }
/** Re-time cues authored at `from` fps for playback at `to` fps: t' = t * from / to (exact rational math). */
export function convertFrameRate(_cues: Cue[], _from: FrameRate, _to: FrameRate): Cue[] { return todo('convertFrameRate'); }

/* ---------- structure ---------- */
export function mergeSubtitles(_inputs: MergeInput[], _mode: MergeMode, _options?: { gapMs?: number }): { cues: Cue[]; conflicts: MergeConflict[] } { return todo('mergeSubtitles'); }
export function splitSubtitles(_cues: Cue[], _spec: SplitSpec, _options?: { resetTimestamps?: boolean }): Cue[][] { return todo('splitSubtitles'); }

/* ---------- repair & quality ---------- */
/** Detect issues in raw text (pre-parse problems like punctuation/numbering) and parsed cues. */
export function detectIssues(_text: string): RepairIssue[] { return todo('detectIssues'); }
export function repairSubtitle(_text: string, _options: RepairOptions): RepairResult { return todo('repairSubtitle'); }
export const DEFAULT_THRESHOLDS: QualityThresholds = {
  maxCps: 17, maxCpl: 42, maxLines: 2, minDurationMs: 833, maxDurationMs: 7000, minGapMs: 83, maxWpm: 200
};
export function qualityReport(_cues: Cue[], _thresholds?: Partial<QualityThresholds>): QualityReport { return todo('qualityReport'); }
/** Characters per second for a cue (markup stripped, line breaks not counted). */
export function charactersPerSecond(_cue: Cue): number { return todo('charactersPerSecond'); }

/* ---------- bilingual & translation ---------- */
export function alignCues(_primary: Cue[], _secondary: Cue[], _options: { mode: 'time' | 'index'; toleranceMs: number }): AlignmentRow[] { return todo('alignCues'); }
export function buildBilingual(_primary: Cue[], _secondary: Cue[], _rows: AlignmentRow[], _options: BilingualOptions): Cue[] { return todo('buildBilingual'); }
export function exportForTranslation(_cues: Cue[], _format: 'txt' | 'json'): string { return todo('exportForTranslation'); }
export function translationRows(_cues: Cue[]): TranslationRow[] { return todo('translationRows'); }
/** Accepts the JSON produced by exportForTranslation, or numbered/blank-line separated plain text. */
export function importTranslation(_source: Cue[], _translated: string): TranslationImportResult { return todo('importTranslation'); }

/* ---------- files & safety ---------- */
/** Neutralize spreadsheet formula injection for a CSV cell (prefix ' for = + - @ \t \r) and quote. */
export function csvCell(_value: string): string { return todo('csvCell'); }
/** Safe base filename (no path separators, control chars, reserved names), max 120 chars. */
export function safeFilename(_name: string, _extension?: string): string { return todo('safeFilename'); }
/** Make names unique: "a.srt", "a (2).srt"… preserving extensions. */
export function uniqueFilenames(_names: string[]): string[] { return todo('uniqueFilenames'); }
/** Replace extension: "movie.en.srt" + "vtt" -> "movie.en.vtt" */
export function replaceExtension(_name: string, _extension: string): string { return todo('replaceExtension'); }

