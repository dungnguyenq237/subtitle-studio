import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateAdEligibility, AD_PAGE_KINDS, type EligibilityInput } from '../../../src/advertising/eligibility';
import { AD_LANGUAGES, adLanguage, isAdLanguageEligible } from '../../../src/advertising/languages';
import { NO_CMP_PROVIDER, currentConsent, normalizeConsent, setConsentProvider } from '../../../src/advertising/consent';
import { renderAdSlot } from '../../../src/advertising/slots';
import { LANGUAGES, PAGE_LOCALES } from '../../../src/i18n/locales';
import { AD_LANGUAGE_CODES, eligible as legacyEligible, mountAd } from '../../../assets/ads.js';

const shipping = JSON.parse(readFileSync(join(process.cwd(), 'assets', 'ads-config.json'), 'utf8'));
const readyConfig = { enabled: true, siteApproved: true, publisherId: 'ca-pub-1234567890123456', slotId: '1234567890' };
const ready: EligibilityInput = {
  config: readyConfig, pageLanguage: 'en', pageKind: 'guide', adEligible: true, consent: 'granted', integrationReady: true
};

describe('evaluateAdEligibility', () => {
  it('accepts only the fully ready combination (control case)', () => {
    expect(evaluateAdEligibility(ready)).toEqual({ eligible: true, reasons: [] });
  });

  it('shipping configuration is ineligible even with every other condition met', () => {
    expect(shipping.enabled).toBe(false);
    expect(shipping.siteApproved).toBe(false);
    const result = evaluateAdEligibility({ ...ready, config: shipping });
    expect(result.eligible).toBe(false);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  const breaks: [string, Partial<EligibilityInput>][] = [
    ['enabled false', { config: { ...readyConfig, enabled: false } }],
    ['enabled truthy non-boolean', { config: { ...readyConfig, enabled: 'true' } }],
    ['site not approved', { config: { ...readyConfig, siteApproved: false } }],
    ['publisher missing', { config: { ...readyConfig, publisherId: '' } }],
    ['publisher malformed', { config: { ...readyConfig, publisherId: 'ca-pub-123' } }],
    ['publisher wrong prefix', { config: { ...readyConfig, publisherId: 'pub-1234567890123456' } }],
    ['slot missing', { config: { ...readyConfig, slotId: '' } }],
    ['slot malformed', { config: { ...readyConfig, slotId: '12345' } }],
    ['config missing', { config: undefined }],
    ['config null', { config: null }],
    ['adEligible false', { adEligible: false }],
    ['adEligible missing', { adEligible: undefined }],
    ['consent denied', { consent: 'denied' }],
    ['consent unknown', { consent: 'unknown' }],
    ['consent boolean true', { consent: true }],
    ['integration not ready', { integrationReady: false }],
    ['integration missing', { integrationReady: undefined }],
    ['language missing', { pageLanguage: undefined }],
    ['kind missing', { pageKind: undefined }],
    ['placement not allowed', { placement: 'sidebar' }]
  ];
  for (const [name, change] of breaks) {
    it(`is ineligible when ${name}`, () => {
      const result = evaluateAdEligibility({ ...ready, ...change });
      expect(result.eligible).toBe(false);
      expect(result.reasons.length).toBeGreaterThan(0);
    });
  }

  it('rejects unsupported and unknown page languages', () => {
    for (const lang of ['fa', 'sw', 'yue', 'arz', 'apc', 'apd', 'pcm', 'wuu', 'bho', 'xx', 'EN', 'en-US', '', 42, null]) {
      expect(evaluateAdEligibility({ ...ready, pageLanguage: lang }).eligible, String(lang)).toBe(false);
    }
  });

  it('never allows editor, legal, info, home or unknown page kinds', () => {
    for (const kind of ['editor', 'legal', 'info', 'home', '404', 'offline', '', null]) {
      expect(evaluateAdEligibility({ ...ready, pageKind: kind }).eligible, String(kind)).toBe(false);
    }
    expect([...AD_PAGE_KINDS].sort()).toEqual(['format', 'guide', 'hub', 'reference', 'tool']);
  });
});

describe('consent boundary', () => {
  it('default provider reports unknown and therefore denies', async () => {
    expect(await NO_CMP_PROVIDER.getConsent()).toBe('unknown');
    expect(await currentConsent()).toBe('unknown');
    expect(evaluateAdEligibility({ ...ready, consent: await currentConsent() }).eligible).toBe(false);
  });

  it('fails closed when a provider throws or returns odd values', async () => {
    setConsentProvider({ getConsent: async () => { throw new Error('cmp down'); }, onChange: () => () => {} });
    expect(await currentConsent()).toBe('unknown');
    setConsentProvider({ getConsent: async () => 'yes' as never, onChange: () => () => {} });
    expect(await currentConsent()).toBe('unknown');
    setConsentProvider(null);
    expect(await currentConsent()).toBe('unknown');
    expect(normalizeConsent(true)).toBe('unknown');
    expect(normalizeConsent('granted')).toBe('granted');
  });
});

describe('build-time slot', () => {
  it('renders nothing for every page kind and locale', () => {
    for (const kind of ['home', 'tool', 'editor', 'hub', 'guide', 'format', 'reference', 'info', 'legal'] as const) {
      for (const locale of PAGE_LOCALES) {
        expect(renderAdSlot({ kind, locale, adEligible: true, position: 'content-end' })).toBe('');
      }
    }
  });
});

describe('language registry', () => {
  it('covers all 38 interface languages exactly once', () => {
    expect(LANGUAGES).toHaveLength(38);
    const codes = AD_LANGUAGES.map(l => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual(LANGUAGES.map(l => l.code).sort());
    for (const l of AD_LANGUAGES) expect(l.note.length).toBeGreaterThan(0);
  });

  it('marks conservative exclusions and unknown codes ineligible', () => {
    for (const code of ['pcm', 'arz', 'apc', 'apd', 'yue', 'wuu', 'bho', 'pnb', 'tl', 'fa', 'sw', 'ha', 'am', 'jv', 'yo']) {
      expect(isAdLanguageEligible(code), code).toBe(false);
    }
    expect(adLanguage('zz')).toBeUndefined();
    expect(isAdLanguageEligible(undefined)).toBe(false);
  });

  it('all static page locales are AdSense-supported', () => {
    for (const locale of PAGE_LOCALES) expect(isAdLanguageEligible(locale), locale).toBe(true);
  });

  it('legacy assets/ads.js mirror matches the registry', () => {
    const fromRegistry = AD_LANGUAGES.filter(l => l.eligible).map(l => l.code).sort();
    expect([...AD_LANGUAGE_CODES].sort()).toEqual(fromRegistry);
  });
});

describe('legacy loader', () => {
  it('keeps v1 eligibility semantics and refuses unsupported page languages', async () => {
    expect(legacyEligible(readyConfig, true)).toBe(true);
    expect(legacyEligible(shipping, true)).toBe(false);
    const slot = { hidden: true };
    const doc = (lang: string) => ({
      documentElement: { lang }, querySelector: () => slot,
      createElement: () => { throw new Error('Unexpected network setup'); }
    });
    expect(await mountAd(readyConfig, { consent: true, doc: doc('fa') as never, win: {} as never })).toBe(false);
    expect(await mountAd(shipping, { consent: true, doc: doc('en') as never, win: {} as never })).toBe(false);
    expect(slot.hidden).toBe(true);
  });

  it('a blocked provider script fails closed without exposing the slot (supported language)', async () => {
    const slot = { hidden: true };
    const doc = { documentElement: { lang: 'en' }, querySelector: () => slot, createElement: () => ({}), head: { append: (s: { onerror(): void }) => s.onerror() } };
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(await mountAd(readyConfig, { consent: true, doc: doc as never, win: {} as never })).toBe(false);
    } finally { console.warn = warn; }
    expect(slot.hidden).toBe(true);
  });
});
