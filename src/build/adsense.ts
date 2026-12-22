/** Single source for AdSense identifiers at build time: assets/ads-config.json (preserved from v1). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface AdsConfig { enabled: boolean; siteApproved: boolean; publisherId: string; slotId: string }

export const ADS_CONFIG: AdsConfig = JSON.parse(readFileSync(join(process.cwd(), 'assets', 'ads-config.json'), 'utf8'));
export const ADSENSE_PUBLISHER_ID = ADS_CONFIG.publisherId;
/** ads.txt seller line derived from the publisher id. */
export const ADS_TXT_LINE = `google.com, ${ADS_CONFIG.publisherId.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`;

export function validateAdsConfig(rootAdsTxt: string): void {
  if (!/^ca-pub-[0-9]{16}$/.test(ADS_CONFIG.publisherId)) throw new Error('Invalid AdSense publisher ID in assets/ads-config.json');
  if (ADS_CONFIG.enabled) throw new Error('Ads activation requires a reviewed CMP integration; keep enabled=false (see ADS.md).');
  if (ADS_CONFIG.siteApproved) throw new Error('siteApproved must stay false until Google reports the site Ready.');
  if (rootAdsTxt.trimEnd() !== ADS_TXT_LINE) throw new Error('Root ads.txt must match the configured AdSense publisher.');
}
