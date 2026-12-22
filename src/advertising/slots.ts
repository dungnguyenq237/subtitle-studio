/**
 * Build-time ad slot rendering. Returns '' unless every eligibility condition passes, so no empty
 * placeholders ever ship while advertising is disabled. (Platform owner: extend with eligibility.ts.)
 */
import type { PageKind } from '../build/types';

export interface SlotRequest { kind: PageKind; locale: string; adEligible: boolean; position: 'content-end' }

export function renderAdSlot(_request: SlotRequest): string {
  return '';
}
