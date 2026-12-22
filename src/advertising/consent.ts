/**
 * Consent boundary for advertising. Pure TS, no DOM access in the default provider.
 *
 * ACTIVATION REQUIREMENT: before ads can ever be served, a Google-certified CMP (IAB TCF v2.2 for EEA/UK/CH,
 * plus any regional frameworks that apply) must be integrated by implementing ConsentProvider as an adapter
 * over that CMP's supported API (e.g. __tcfapi), including withdrawal handling via onChange. See ADS.md.
 *
 * Rules:
 * - No homemade banner. A localStorage/cookie flag set by this site is NEVER treated as consent.
 * - Missing, failed or ambiguous signals resolve to 'unknown', which eligibility treats as no consent.
 */
export type ConsentState = 'granted' | 'denied' | 'unknown';

export interface ConsentProvider {
  /** Resolve the current advertising consent signal. Must never throw; resolve 'unknown' on any failure. */
  getConsent(): Promise<ConsentState>;
  /** Subscribe to changes (grant, deny, withdraw). Returns an unsubscribe function. */
  onChange(callback: (state: ConsentState) => void): () => void;
}

/** Default provider: no CMP is integrated, so consent is always unknown and never changes. */
export const NO_CMP_PROVIDER: ConsentProvider = Object.freeze({
  getConsent: async (): Promise<ConsentState> => 'unknown',
  onChange: (_callback: (state: ConsentState) => void) => () => { /* nothing to unsubscribe */ }
});

let provider: ConsentProvider = NO_CMP_PROVIDER;

/** Replace the provider only with a reviewed, certified-CMP adapter (see the activation requirement above). */
export function setConsentProvider(next: ConsentProvider | null): void {
  provider = next ?? NO_CMP_PROVIDER;
}

export function getConsentProvider(): ConsentProvider { return provider; }

/** Normalize any value to a ConsentState; only the exact strings 'granted'/'denied' are recognized. */
export function normalizeConsent(value: unknown): ConsentState {
  return value === 'granted' || value === 'denied' ? value : 'unknown';
}

/** Current consent through the active provider; any error or odd value fails closed to 'unknown'. */
export async function currentConsent(): Promise<ConsentState> {
  try { return normalizeConsent(await provider.getConsent()); } catch { return 'unknown'; }
}
