/**
 * One batch conversion job. Pure (no DOM): runs inside src/workers/convert.worker.ts and, when Workers are
 * unavailable, on the main thread. Message protocol shared by both paths.
 */
import {
  analyzeLoss, encodeUtf8, extensionFor, parseSubtitle, replaceExtension, serializeSubtitle, shiftCues,
  type OutputFormat, type Severity, type SubtitleFormat
} from '../../../core';

export interface ConvertRequest {
  id: number;
  text: string;
  filename: string;
  target: OutputFormat;
  /** Shared timing offset in ms (negative = earlier). Cues pushed below 0 are clamped. */
  offsetMs: number;
  bom: boolean;
  lineEnding: '\n' | '\r\n';
}

export interface ConvertLossItem { code: string; count: number; severity: Severity; message: string }

export interface ConvertSuccess {
  id: number;
  ok: true;
  /** UTF-8 bytes of the converted file (BOM included when requested). Transferred, not copied. */
  output: Uint8Array;
  filename: string;
  source: SubtitleFormat;
  cues: number;
  clamped: number;
  loss: ConvertLossItem[];
  /** Number of non-fatal parse diagnostics. */
  warnings: number;
}

export interface ConvertFailure {
  id: number;
  ok: false;
  filename: string;
  error: { code: string; message: string; params?: Record<string, string | number> };
}

export type ConvertResponse = ConvertSuccess | ConvertFailure;

export function runConvert(req: ConvertRequest): ConvertResponse {
  const fail = (code: string, message: string, params?: Record<string, string | number>): ConvertFailure =>
    ({ id: req.id, ok: false, filename: req.filename, error: { code, message, params } });
  try {
    const doc = parseSubtitle(req.text, { filename: req.filename, lenient: true });
    if (!doc.cues.length) return fail('no-cues', 'No subtitle cues were found.');
    let cues = doc.cues;
    let clamped = 0;
    if (req.offsetMs) {
      const shifted = shiftCues(cues, req.offsetMs, { negative: 'clamp' });
      cues = shifted.cues;
      clamped = shifted.clamped;
    }
    const prepared = { ...doc, cues };
    const loss = analyzeLoss(prepared, req.target);
    const text = serializeSubtitle(prepared, req.target, { lineEnding: req.lineEnding });
    return {
      id: req.id,
      ok: true,
      output: encodeUtf8(text, req.bom),
      filename: replaceExtension(req.filename, extensionFor(req.target)),
      source: doc.format,
      cues: cues.length,
      clamped,
      loss: loss.lossless ? [] : loss.items.map(i => ({ code: i.code, count: i.count, severity: i.severity, message: i.message })),
      warnings: doc.diagnostics.length
    };
  } catch (error) {
    const e = error as { code?: unknown; message?: unknown; params?: Record<string, string | number> };
    if (typeof e?.code === 'string') return fail(e.code, String(e.message ?? e.code), e.params);
    return fail('internal', error instanceof Error ? error.message : String(error));
  }
}
