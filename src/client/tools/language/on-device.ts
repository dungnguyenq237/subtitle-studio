/**
 * Optional on-device translation through the browser's built-in Translator API (Chrome, when supported).
 * The browser runs the model locally; this module never sends text over the network itself.
 * Declarations are local because lib.dom may not include these experimental APIs yet.
 */

export type TranslatorAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface DownloadProgressEvent extends Event { loaded: number }
interface CreateMonitor {
  addEventListener(type: 'downloadprogress', listener: (event: DownloadProgressEvent) => void): void;
}
interface TranslatorInstance {
  translate(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  destroy?(): void;
}
interface TranslatorStatic {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<TranslatorAvailability>;
  create(options: { sourceLanguage: string; targetLanguage: string; signal?: AbortSignal; monitor?: (m: CreateMonitor) => void }): Promise<TranslatorInstance>;
}
interface DetectionResult { detectedLanguage?: string; confidence?: number }
interface DetectorInstance { detect(input: string, options?: { signal?: AbortSignal }): Promise<DetectionResult[]>; destroy?(): void }
interface LanguageDetectorStatic {
  availability(options?: Record<string, unknown>): Promise<TranslatorAvailability>;
  create(options?: { monitor?: (m: CreateMonitor) => void }): Promise<DetectorInstance>;
}

function translatorApi(): TranslatorStatic | null {
  try {
    const api = (self as unknown as { Translator?: TranslatorStatic }).Translator;
    return 'Translator' in self && api && typeof api.create === 'function' && typeof api.availability === 'function' ? api : null;
  } catch { return null; }
}
function detectorApi(): LanguageDetectorStatic | null {
  try {
    const api = (self as unknown as { LanguageDetector?: LanguageDetectorStatic }).LanguageDetector;
    return 'LanguageDetector' in self && api && typeof api.create === 'function' ? api : null;
  } catch { return null; }
}

export const hasTranslator = (): boolean => translatorApi() !== null;
export const hasLanguageDetector = (): boolean => detectorApi() !== null;

export async function translatorAvailability(sourceLanguage: string, targetLanguage: string): Promise<TranslatorAvailability> {
  const api = translatorApi();
  if (!api) return 'unavailable';
  try { return await api.availability({ sourceLanguage, targetLanguage }); } catch { return 'unavailable'; }
}

/** Detect the language of a text sample on the device. Returns a BCP-47 code or null. */
export async function detectLanguage(sample: string): Promise<string | null> {
  const api = detectorApi();
  if (!api) return null;
  let detector: DetectorInstance | null = null;
  try {
    detector = await api.create();
    const results = await detector.detect(sample);
    const best = results.find(r => r.detectedLanguage && r.detectedLanguage !== 'und');
    return best?.detectedLanguage ?? null;
  } catch { return null; } finally { try { detector?.destroy?.(); } catch { } }
}

export interface TranslateJob {
  sourceLanguage: string;
  targetLanguage: string;
  /** Items to translate (index is an opaque caller key). */
  items: { index: number; text: string }[];
  signal: AbortSignal;
  onDownload?(fraction: number): void;
  onProgress(done: number, total: number): void;
  onResult(index: number, text: string): void;
}

export interface TranslateOutcome { done: number; failed: number[]; cancelled: boolean }

/**
 * Translate items one by one. Must be started from a user gesture (the browser may need to download a model).
 * Throws when the pair is unavailable or the translator cannot be created.
 */
export async function translateOnDevice(job: TranslateJob): Promise<TranslateOutcome> {
  const api = translatorApi();
  if (!api) throw new Error('unavailable');
  const translator = await api.create({
    sourceLanguage: job.sourceLanguage,
    targetLanguage: job.targetLanguage,
    signal: job.signal,
    monitor(m) {
      try { m.addEventListener('downloadprogress', e => job.onDownload?.(typeof e.loaded === 'number' ? e.loaded : 0)); } catch { }
    }
  });
  const outcome: TranslateOutcome = { done: 0, failed: [], cancelled: false };
  try {
    for (const item of job.items) {
      if (job.signal.aborted) { outcome.cancelled = true; break; }
      try {
        // Whole cue as one sentence-friendly line: sentences often continue across subtitle line breaks.
        const source = item.text.replace(/\s*\n\s*/g, ' ').trim();
        job.onResult(item.index, source ? await translator.translate(source, { signal: job.signal }) : '');
        outcome.done++;
      } catch (error) {
        if (job.signal.aborted || (error as { name?: string })?.name === 'AbortError') { outcome.cancelled = true; break; }
        outcome.failed.push(item.index);
      }
      job.onProgress(outcome.done + outcome.failed.length, job.items.length);
    }
  } finally {
    try { translator.destroy?.(); } catch { }
  }
  return outcome;
}
