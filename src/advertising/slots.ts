/**
 * Build-time ad slot rendering. Returns '' unless every eligibility condition passes, so no empty
 * placeholders ever ship. At build time consent is always 'unknown' (consent is a runtime, per-visitor
 * signal from a certified CMP) and no integration exists, so this currently always returns ''.
 * Activation (ADS.md) must replace this with a reserved, labelled container that the runtime fills only
 * after evaluateAdEligibility passes with a real CMP signal.
 */
import type { PageKind } from '../build/types';
import { ADS_CONFIG } from '../build/adsense';
import { evaluateAdEligibility } from './eligibility';

export interface SlotRequest { kind: PageKind; locale: string; adEligible: boolean; position: 'content-end' }

/** No reviewed CMP + provider integration exists in this codebase. */
export const AD_INTEGRATION_READY = false;

export function renderAdSlot(request: SlotRequest): string {
  const result = evaluateAdEligibility({
    config: ADS_CONFIG,
    pageLanguage: request.locale,
    pageKind: request.kind,
    adEligible: request.adEligible,
    placement: request.position,
    consent: 'unknown',
    integrationReady: AD_INTEGRATION_READY
  });
  if (!result.eligible) return '';
  // Unreachable while consent is 'unknown'. If a future change makes it reachable, fail the build rather than
  // ship an unreviewed slot: activation must implement the reserved, labelled container deliberately.
  throw new Error('Ad slot markup is not implemented; complete the ADS.md activation review first.');
}
