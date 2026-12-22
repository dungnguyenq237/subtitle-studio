/**
 * Subtitle engine types. This is the stable contract shared by every tool, the editor and workers.
 * All times are integer milliseconds (Number.isSafeInteger). Engine code never touches the DOM.
 */

/** Input formats the engine can parse. */
export type SubtitleFormat = 'srt' | 'vtt' | 'ass' | 'ssa' | 'sbv' | 'ttml' | 'dfxp' | 'txt';
/** Output formats the engine can serialize. */
export type OutputFormat = 'srt' | 'vtt' | 'ass' | 'sbv' | 'ttml' | 'txt' | 'csv' | 'json';

export type Severity = 'info' | 'warning' | 'error';

/**
 * A localizable message. `code` maps to the catalog key `diag.<code>` (src/i18n/messages/<locale>/core.json);
 * `message` is the English fallback with params already interpolated.
 */
export interface Diagnostic {
  code: string;
  severity: Severity;
  message: string;
  params?: Record<string, string | number>;
  /** Zero-based cue index when the diagnostic concerns a cue. */
  cueIndex?: number;
  /** One-based source line when known. */
  line?: number;
}

export interface Cue {
  /** Stable internal id (unique within a document). Used by the editor, undo and alignment. Not exported. */
  id: string;
  start: number;
  end: number;
  /**
   * Text with '\n' line breaks. Inline markup is normalized to a safe subset: <i>, <b>, <u> (lowercase, nested).
   * Everything else (ASS override tags, VTT classes/voices, font colors, positioning) lives in the fields below
   * or is reported via LossReport. Treat as untrusted: render with textContent only.
   */
  text: string;
  /** Original cue identifier (WebVTT cue id or SRT sequence number as written). */
  identifier?: string;
  /** Raw WebVTT cue settings, e.g. "align:start line:10%". */
  settings?: string;
  /** Speaker / voice (VTT <v Name>, ASS Name field). */
  speaker?: string;
  /** ASS/SSA style name. */
  style?: string;
  /** ASS-specific event fields preserved for ASS→ASS round trips. */
  ass?: { layer?: number; marginL?: number; marginR?: number; marginV?: number; effect?: string; rawText?: string };
  /** TTML region / style references. */
  region?: string;
}

export interface AssStyle {
  name: string;
  fontName: string;
  fontSize: number;
  primaryColour: string;
  secondaryColour?: string;
  outlineColour?: string;
  backColour: string;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  outline: number;
  shadow: number;
  /** Numpad alignment 1-9 (ASS) */
  alignment: number;
  marginL: number;
  marginR: number;
  marginV: number;
  /** Raw "Style:" line when parsed, for lossless ASS→ASS output. */
  raw?: string;
}

export interface DocumentMeta {
  title?: string;
  /** WebVTT header text after "WEBVTT", plus NOTE/STYLE/REGION blocks preserved verbatim. */
  vtt?: { header?: string; notes?: string[]; styles?: string[]; regions?: string[] };
  /** ASS [Script Info] key/values and styles. */
  ass?: {
    scriptInfo: Record<string, string>; styles: AssStyle[]; extraSections?: string;
    /** Raw 'Comment:' event lines, re-emitted for ASS→ASS. */
    comments?: string[];
  };
  /** TTML document language and raw head when present. */
  ttml?: { lang?: string; frameRate?: number; tickRate?: number };
  /**
   * Features removed while parsing that no output can restore (loss code → affected cue count),
   * e.g. WebVTT classes, TTML style references. Read by analyzeLoss.
   */
  dropped?: Record<string, number>;
}

export interface SubtitleDocument {
  /** Detected/declared source format. */
  format: SubtitleFormat;
  cues: Cue[];
  meta: DocumentMeta;
  /** Non-fatal parse diagnostics (skipped blocks, repaired punctuation, metadata notes). */
  diagnostics: Diagnostic[];
}

export interface DetectResult {
  format: SubtitleFormat | null;
  confidence: 'high' | 'medium' | 'low';
}

export interface ParseOptions {
  /** Force a format instead of detecting. */
  format?: SubtitleFormat;
  /** Used as a detection hint (extension). */
  filename?: string;
  /** For TXT input: default cue duration in ms when no timing exists (default 2000). */
  txtCueDuration?: number;
  /** Lenient mode tolerates and reports malformed blocks instead of throwing (default true). */
  lenient?: boolean;
}

export interface SerializeOptions {
  /** SRT/VTT: renumber cues 1..n (default true for SRT). VTT keeps identifiers when present unless false. */
  keepIdentifiers?: boolean;
  /** Line ending for output (default '\n'; CRLF available for legacy players). */
  lineEnding?: '\n' | '\r\n';
  /** Strip <i>/<b>/<u> markup (TXT is always plain). */
  stripFormatting?: boolean;
  /** ASS output: style overrides for the default style. */
  assStyle?: Partial<AssStyle>;
  /** ASS output: PlayResX/PlayResY (default 1920x1080). */
  assResolution?: { x: number; y: number };
  /** TXT output options. */
  txt?: TextExtractOptions;
  /** TTML output: xml:lang (default: document language, else 'und'). */
  ttmlLang?: string;
  /** JSON output: pretty print (default true). */
  pretty?: boolean;
  /** Add UTF-8 BOM (some legacy Windows players need it). Serializers return strings; callers add BOM bytes. */
}

export interface TextExtractOptions {
  stripFormatting?: boolean;
  /** Join cues into paragraphs (sentence-aware) instead of one cue per line. */
  mergeParagraphs?: boolean;
  /** Keep "Speaker:" prefixes / voice names. */
  keepSpeakers?: boolean;
  /** Remove exact consecutive duplicate lines typical of rolling (auto-generated) captions. */
  dedupeRolling?: boolean;
  /** Blank line between cues (when not merging). */
  blankLineBetween?: boolean;
}

export interface LossItem {
  /** e.g. 'styling', 'positioning', 'identifiers', 'voices', 'regions', 'notes', 'karaoke', 'colors', 'timing-precision' */
  code: string;
  message: string;
  /** Number of affected cues (or blocks). */
  count: number;
  severity: Severity;
}

export interface LossReport {
  target: OutputFormat;
  items: LossItem[];
  /** True when nothing representable is lost. */
  lossless: boolean;
}

export interface ConvertResult {
  output: string;
  document: SubtitleDocument;
  loss: LossReport;
  diagnostics: Diagnostic[];
}

/** Exact rational frame rate, e.g. 24000/1001 for 23.976. */
export interface FrameRate { num: number; den: number }

export interface DriftPoints {
  /** Original time of an early reference cue (ms) */
  firstOriginal: number;
  /** Desired time for that cue */
  firstTarget: number;
  /** Original time of a late reference cue */
  lastOriginal: number;
  /** Desired time for that cue */
  lastTarget: number;
}

export interface LinearTransform {
  /** target = round(original * scale + offset) */
  scale: number;
  offset: number;
}

export type MergeMode = 'sequential' | 'timeline';

export interface MergeInput {
  cues: Cue[];
  /** Additional per-file offset in ms (applied before merging). */
  offset?: number;
  label?: string;
}

export interface MergeConflict { a: number; b: number; overlapMs: number }

export type SplitSpec =
  | { by: 'time'; at: number[] }            // split points in ms
  | { by: 'cue'; at: number[] }             // 1-based cue numbers that START a new part
  | { by: 'duration'; every: number }       // ms per part
  | { by: 'count'; parts: number };         // equal number of cues per part

export type RepairKind =
  | 'missing-number' | 'duplicate-number' | 'timing-punctuation' | 'extra-whitespace' | 'duplicate-cue'
  | 'empty-cue' | 'unordered' | 'malformed-timestamp' | 'overlap' | 'invalid-duration' | 'too-short'
  | 'too-long' | 'mojibake' | 'broken-line-breaks';

export interface RepairIssue {
  kind: RepairKind;
  /** true = safe to fix automatically; false = needs user judgment */
  safe: boolean;
  cueIndex?: number;
  line?: number;
  message: string;
  params?: Record<string, string | number>;
}

export interface RepairOptions {
  /** Kinds to fix. Unsafe kinds are only applied when explicitly listed. */
  fix: RepairKind[];
  minDurationMs?: number;
  maxDurationMs?: number;
}

export interface RepairResult {
  cues: Cue[];
  output: string;
  applied: RepairIssue[];
  remaining: RepairIssue[];
}

export interface QualityThresholds {
  maxCps: number;          // default 17
  maxCpl: number;          // characters per line, default 42
  maxLines: number;        // default 2
  minDurationMs: number;   // default 833 (5/6 s)
  maxDurationMs: number;   // default 7000
  minGapMs: number;        // default 83 (~2 frames)
  maxWpm: number;          // default 200
}

export type QualityIssueKind =
  | 'cps' | 'cpl' | 'lines' | 'short' | 'long' | 'gap' | 'overlap' | 'empty' | 'wpm' | 'unordered';

export interface QualityIssue {
  kind: QualityIssueKind;
  cueIndex: number;
  severity: Severity;
  message: string;
  params?: Record<string, string | number>;
  value?: number;
  limit?: number;
}

export interface QualityReport {
  totalCues: number;
  /** first start to last end */
  totalDurationMs: number;
  averageDurationMs: number;
  longest?: { cueIndex: number; durationMs: number };
  shortest?: { cueIndex: number; durationMs: number };
  averageCps: number;
  maxCps: number;
  averageWpm: number;
  maxLineLength: number;
  maxLinesPerCue: number;
  overlaps: number;
  emptyCues: number;
  issues: QualityIssue[];
  thresholds: QualityThresholds;
}

export interface AlignmentRow {
  primary?: number;    // index into primary cues
  secondary?: number;  // index into secondary cues
  /** absolute start difference in ms when both exist */
  deltaMs?: number;
}

export interface BilingualOptions {
  primaryFirst: boolean;
  /** Colors (hex #RRGGBB) used in ASS output or SRT <font color> when enabled. */
  colors?: { primary?: string; secondary?: string };
}

export type EncodingName =
  | 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1252' | 'windows-1258' | 'iso-8859-1' | 'windows-1250'
  | 'windows-1251' | 'shift_jis' | 'gb18030' | 'big5' | 'euc-kr';

export interface DecodeResult {
  text: string;
  encoding: EncodingName;
  hadBom: boolean;
  confidence: 'high' | 'medium' | 'low';
  /** Count of U+FFFD replacement characters produced */
  replacements: number;
}

export interface DecodeCandidate extends DecodeResult {
  /** Higher is more plausible. */
  score: number;
}

export interface TranslationRow { id: string; index: number; start: number; end: number; text: string }

export interface TranslationImportResult {
  cues: Cue[];
  /** zero-based indexes of source cues with no translation */
  missing: number[];
  /** translated entries that did not match any source cue */
  extra: number;
}

/** Error thrown for unrecoverable input problems. `code` is localizable via diag.<code>. */
export class SubtitleError extends Error {
  readonly code: string;
  readonly params?: Record<string, string | number>;
  readonly line?: number;
  constructor(code: string, message: string, params?: Record<string, string | number>, line?: number) {
    super(message);
    this.name = 'SubtitleError';
    this.code = code;
    this.params = params;
    this.line = line;
  }
}
