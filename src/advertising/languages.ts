/**
 * AdSense language eligibility registry for our 38 interface languages.
 *
 * Source: Google AdSense Help, "AdSense supported languages" (https://support.google.com/adsense/answer/9727),
 * verified 2026-12-22. Google: "Placing Google ad code on pages with content primarily in an unsupported
 * language is not permitted." The supported list at that date:
 *   Arabic, Bengali, Bulgarian, Catalan, Chinese (simplified), Chinese (traditional), Croatian, Czech, Danish,
 *   Dutch, English, Estonian, Filipino, Finnish, French, German, Greek, Gujarati, Hebrew, Hindi, Hungarian,
 *   Indonesian, Italian, Japanese, Kannada, Korean, Latvian, Lithuanian, Malay, Malayalam, Marathi, Norwegian,
 *   Polish, Portuguese, Punjabi, Romanian, Russian, Serbian, Slovak, Slovenian, Spanish (European),
 *   Spanish (Latin American), Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Urdu, Vietnamese.
 *
 * Policy (fail closed):
 * - The language evaluated is the PAGE content language (static page locale: en, vi, es, pt, ja), never the
 *   runtime interface language a visitor picks; runtime translation only changes shared chrome.
 * - Regional varieties, dialects and script variants that Google does not name explicitly are NOT eligible
 *   (e.g. Egyptian/Levantine/Sudanese Arabic, Cantonese, Wu, Shahmukhi Punjabi). Uncertain = not eligible.
 * - Unknown codes are not eligible.
 * Re-verify against Google's page before activation; the list changes over time.
 */
export interface AdLanguage {
  /** Our interface language code (assets/languages.js). */
  code: string;
  eligible: boolean;
  /** Matching name on Google's list, or the reason it is not eligible. */
  note: string;
}

export const AD_LANGUAGE_SOURCE = 'https://support.google.com/adsense/answer/9727';
export const AD_LANGUAGE_VERIFIED = '2026-12-22';

const yes = (code: string, note: string): AdLanguage => ({ code, eligible: true, note });
const no = (code: string, note: string): AdLanguage => ({ code, eligible: false, note });

export const AD_LANGUAGES: readonly AdLanguage[] = Object.freeze([
  yes('en', 'English'),
  yes('zh', 'Chinese (simplified) — our zh is Mandarin, Simplified script (CN)'),
  yes('hi', 'Hindi'),
  yes('es', 'Spanish (European) / Spanish (Latin American)'),
  yes('ar', 'Arabic — Modern Standard Arabic only'),
  yes('fr', 'French'),
  yes('bn', 'Bengali (Bangla)'),
  yes('pt', 'Portuguese'),
  yes('id', 'Indonesian'),
  yes('ur', 'Urdu'),
  yes('ru', 'Russian'),
  yes('de', 'German'),
  yes('ja', 'Japanese'),
  no('pcm', 'Nigerian Pidgin is not on Google\'s list'),
  no('arz', 'Egyptian Arabic: regional variety not named by Google; conservative exclusion (uncertain)'),
  yes('mr', 'Marathi'),
  yes('vi', 'Vietnamese'),
  yes('te', 'Telugu'),
  no('sw', 'Swahili is not on Google\'s list'),
  no('ha', 'Hausa is not on Google\'s list'),
  yes('tr', 'Turkish'),
  no('pnb', 'Punjabi in Shahmukhi script: Google lists "Punjabi" without script; conservative exclusion (uncertain)'),
  no('tl', 'Tagalog: Google lists "Filipino"; equivalence not confirmed by Google; conservative exclusion (uncertain)'),
  yes('ta', 'Tamil'),
  no('yue', 'Cantonese: Google lists Chinese scripts, not written Cantonese; conservative exclusion (uncertain)'),
  no('wuu', 'Wu Chinese is not on Google\'s list'),
  no('fa', 'Persian is not on Google\'s list'),
  yes('ko', 'Korean'),
  no('am', 'Amharic is not on Google\'s list'),
  yes('th', 'Thai'),
  no('jv', 'Javanese is not on Google\'s list'),
  yes('it', 'Italian'),
  yes('gu', 'Gujarati'),
  yes('kn', 'Kannada'),
  no('apc', 'Levantine Arabic: regional variety not named by Google; conservative exclusion (uncertain)'),
  no('apd', 'Sudanese Arabic: regional variety not named by Google; conservative exclusion (uncertain)'),
  no('yo', 'Yoruba is not on Google\'s list'),
  no('bho', 'Bhojpuri is not on Google\'s list')
]);

const BY_CODE = new Map(AD_LANGUAGES.map(l => [l.code, l]));

export function adLanguage(code: unknown): AdLanguage | undefined {
  return typeof code === 'string' ? BY_CODE.get(code) : undefined;
}

/** True only for an exact registry code marked eligible. Region subtags, casing variants and unknowns fail. */
export function isAdLanguageEligible(code: unknown): boolean {
  return adLanguage(code)?.eligible === true;
}
