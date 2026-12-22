/**
 * Privacy-conscious analytics boundary. DISABLED by default: no provider, no network requests.
 * Only allow-listed, non-sensitive attributes pass. Subtitle text, filenames, video info, clipboard,
 * translations and project contents are never accepted. (Platform owner may extend providers.)
 */
export type AnalyticsEvent =
  | 'tool_opened' | 'sample_loaded' | 'conversion_started' | 'conversion_completed' | 'conversion_failed'
  | 'subtitle_repaired' | 'editor_opened' | 'batch_completed' | 'guide_opened' | 'related_tool_opened'
  | 'language_changed' | 'output_downloaded';

export interface SafeAttributes {
  tool?: string;
  from?: string;
  to?: string;
  locale?: string;
  /** Bucketed counts only (e.g. '1-10', '11-100'). */
  cues?: string;
  files?: string;
  error?: string;
}

const ALLOWED = new Set<keyof SafeAttributes>(['tool', 'from', 'to', 'locale', 'cues', 'files', 'error']);
const SAFE_VALUE = /^[a-z0-9_.:+-]{1,40}$/i;

export interface AnalyticsProvider { send(event: AnalyticsEvent, attributes: SafeAttributes): void }
let provider: AnalyticsProvider | null = null;

/*
 * Wiring a provider in future (not done in this build; requires a privacy review, Privacy page update and,
 * where required, consent from a certified CMP — see src/advertising/consent.ts):
 * - Prefer a cookieless, privacy-friendly, self-hostable endpoint on our own origin, e.g.
 *     setAnalyticsProvider({ send: (event, attrs) => navigator.sendBeacon('/api/e', JSON.stringify({ event, ...attrs })) });
 *   (the service worker never caches non-GET requests, so beacons are unaffected).
 * - If GA4 is ever chosen: load gtag only after an affirmative consent signal, use Consent Mode, disable
 *   Google signals and ad personalization, and send({event, attrs}) via gtag('event', event, attrs).
 *   No measurement ID is committed here; it would come from build configuration after review.
 * - Never send page URLs containing query strings, file names, subtitle text, translations or project data.
 *   Only sanitize() output (allow-listed keys, short token values) may leave the device.
 */

/** Register a provider (none is registered in this build). */
export function setAnalyticsProvider(p: AnalyticsProvider | null): void { provider = p; }

/** True only when a provider has been registered (never in this build). */
export function isAnalyticsEnabled(): boolean { return provider !== null; }

export function sanitize(attributes: Record<string, unknown>): SafeAttributes {
  const out: SafeAttributes = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (!ALLOWED.has(key as keyof SafeAttributes) || typeof value !== 'string' || !SAFE_VALUE.test(value)) continue;
    out[key as keyof SafeAttributes] = value;
  }
  return out;
}

export function bucket(n: number): string {
  return n <= 0 ? '0' : n <= 10 ? '1-10' : n <= 100 ? '11-100' : n <= 1000 ? '101-1000' : '1000+';
}

export function track(event: AnalyticsEvent, attributes: Record<string, unknown> = {}): void {
  if (!provider) return;
  try { provider.send(event, sanitize(attributes)); } catch { }
}
