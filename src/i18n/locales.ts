/**
 * Locale model.
 * - INTERFACE languages: all 38 entries of the existing registry (assets/languages.js, authoritative).
 *   Shared UI (header, footer, navigation, common controls) is translated at runtime for every one.
 * - PAGE locales: languages with fully translated, statically generated, indexable pages.
 */
import { languages as registry } from '../../assets/languages.js';

export interface InterfaceLanguage { code: string; name: string; country: string; flag: string; dir: 'ltr' | 'rtl' }

export const LANGUAGES: InterfaceLanguage[] = registry as InterfaceLanguage[];

export const PAGE_LOCALES = ['en', 'vi', 'es', 'pt', 'ja'] as const;
export type PageLocale = typeof PAGE_LOCALES[number];
export const DEFAULT_LOCALE: PageLocale = 'en';

export const OG_LOCALE: Record<PageLocale, string> = {
  en: 'en_US', vi: 'vi_VN', es: 'es_ES', pt: 'pt_BR', ja: 'ja_JP'
};

export function isPageLocale(code: string): code is PageLocale {
  return (PAGE_LOCALES as readonly string[]).includes(code);
}

export function languageByCode(code: string): InterfaceLanguage | undefined {
  return LANGUAGES.find(l => l.code === code);
}

export function dirOf(code: string): 'ltr' | 'rtl' {
  return languageByCode(code)?.dir ?? 'ltr';
}

/** '/srt-to-vtt/' + 'vi' => '/vi/srt-to-vtt/' */
export function localizePath(path: string, locale: PageLocale): string {
  return locale === DEFAULT_LOCALE ? path : `/${locale}${path}`;
}
