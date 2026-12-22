/** Client message lookup. Messages are embedded per page by the build (#page-data). */
export interface PageData {
  locale: string;
  pageId: string;
  kind: string;
  alternates: Record<string, string>;
  messages: Record<string, string>;
  workers: Record<string, string>;
}

let cached: PageData | undefined;
export function pageData(): PageData {
  if (cached) return cached;
  const node = typeof document !== 'undefined' ? document.getElementById('page-data') : null;
  cached = node?.textContent ? JSON.parse(node.textContent) as PageData
    : { locale: 'en', pageId: '', kind: '', alternates: {}, messages: {}, workers: {} };
  return cached;
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

/** t('common.key', {vars}). Tool UI strings are under 'ui.<key>'. Returns the key itself when missing (visible in QA). */
export function t(key: string, vars?: Record<string, string | number>): string {
  const template = pageData().messages[key];
  if (template === undefined) {
    if (typeof console !== 'undefined') console.warn('[i18n] missing', key);
    return key;
  }
  return interpolate(template, vars);
}
export const ui = (key: string, vars?: Record<string, string | number>): string => t('ui.' + key, vars);
export const has = (key: string): boolean => key in pageData().messages;

/** Overlay a runtime catalog (non-page interface languages): only shared keys get replaced. */
export function overlayMessages(catalog: Record<string, string>): void {
  Object.assign(pageData().messages, catalog);
}

/** Localize an engine diagnostic / issue: uses diag.<code> when the catalog has it, else the English message. */
export function describe(item: { code?: string; kind?: string; message: string; params?: Record<string, string | number> }, prefix = 'diag.'): string {
  const key = prefix + (item.code ?? item.kind ?? '');
  return has(key) ? t(key, item.params) : item.message;
}

export function locale(): string { return document.documentElement.lang || pageData().locale; }

export function formatNumber(n: number, digits = 0): string {
  try { return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(n); } catch { return n.toFixed(digits); }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 1)} KB`;
  return `${formatNumber(bytes / 1024 / 1024, 1)} MB`;
}

const FORMAT_LABELS: Record<string, string> = {
  srt: 'SRT', vtt: 'WebVTT', ass: 'ASS', ssa: 'SSA', sbv: 'SBV', ttml: 'TTML', dfxp: 'DFXP', txt: 'TXT', csv: 'CSV', json: 'JSON'
};
export const formatLabel = (format: string | null | undefined): string => (format ? FORMAT_LABELS[format] ?? format.toUpperCase() : '?');
