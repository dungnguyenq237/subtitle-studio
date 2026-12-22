/**
 * Pure, fail-closed advertising eligibility. No I/O; safe for build and client.
 * Every condition must hold; anything missing, malformed or unknown makes the page ineligible.
 */
import { isAdLanguageEligible } from './languages';
import type { ConsentState } from './consent';

export interface AdConfigLike { enabled?: unknown; siteApproved?: unknown; publisherId?: unknown; slotId?: unknown }

export type AdPlacement = 'content-end';

export interface EligibilityInput {
  config: AdConfigLike | null | undefined;
  /** Static page content language (page locale), not the runtime interface language. */
  pageLanguage: unknown;
  pageKind: unknown;
  /** Page declares enough publisher content to ever carry an ad. */
  adEligible: unknown;
  consent: ConsentState | unknown;
  /** A reviewed CMP + provider integration exists for this build/runtime. */
  integrationReady: unknown;
  /** Defaults to 'content-end' (the only placement implemented). */
  placement?: unknown;
}

export interface EligibilityResult { eligible: boolean; reasons: string[] }

export const PUBLISHER_ID_PATTERN = /^ca-pub-\d{16}$/;
export const SLOT_ID_PATTERN = /^\d{10}$/;

/**
 * Page kinds that may ever carry an ad, and only at the end of publisher content, away from controls.
 * Never: home (primary tool entry, controls above the fold), editor (full-screen app; risk of accidental
 * clicks), info/legal (trust pages: about, contact, privacy, terms…), and anything unknown (404, offline…).
 */
export const AD_PAGE_KINDS: ReadonlySet<string> = new Set(['guide', 'format', 'reference', 'hub', 'tool']);
export const AD_PLACEMENTS: ReadonlySet<string> = new Set<AdPlacement>(['content-end']);

export function evaluateAdEligibility(input: EligibilityInput): EligibilityResult {
  const reasons: string[] = [];
  const config = (input && typeof input.config === 'object' && input.config) || {};
  if (config.enabled !== true) reasons.push('config.enabled is not true');
  if (config.siteApproved !== true) reasons.push('config.siteApproved is not true');
  if (typeof config.publisherId !== 'string' || !PUBLISHER_ID_PATTERN.test(config.publisherId)) reasons.push('publisherId is missing or malformed');
  if (typeof config.slotId !== 'string' || !SLOT_ID_PATTERN.test(config.slotId)) reasons.push('slotId is missing or malformed');
  if (!isAdLanguageEligible(input?.pageLanguage)) reasons.push(`page language ${JSON.stringify(input?.pageLanguage ?? null)} is not AdSense-supported or unknown`);
  if (typeof input?.pageKind !== 'string' || !AD_PAGE_KINDS.has(input.pageKind)) reasons.push(`page kind ${JSON.stringify(input?.pageKind ?? null)} never carries ads`);
  const placement = input?.placement === undefined ? 'content-end' : input.placement;
  if (typeof placement !== 'string' || !AD_PLACEMENTS.has(placement)) reasons.push('placement is not allowed');
  if (input?.adEligible !== true) reasons.push('page is not marked adEligible');
  if (input?.consent !== 'granted') reasons.push(`consent is ${input?.consent === 'denied' ? 'denied' : 'unknown'}`);
  if (input?.integrationReady !== true) reasons.push('certified CMP/provider integration is not ready');
  return { eligible: reasons.length === 0, reasons };
}
