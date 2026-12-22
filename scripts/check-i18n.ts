/**
 * Message catalog and localized content checks.
 * - src/i18n/messages/<code>/<ns>.json for all interface languages (assets/languages.js)
 * - src/content/tools/<locale>/<slug>.json and src/content/home/<locale>.json against English
 * Usage: npm run check:i18n
 * Errors: missing catalogs, missing keys in page locales, placeholder mismatches, empty values, unsafe markup,
 * invalid JSON. Warnings: missing keys in other languages, extra keys, incomplete localized content files.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGUAGES, PAGE_LOCALES, isPageLocale } from '../src/i18n/locales';
import { toolContentGaps, type ToolContent } from '../src/build/content';
import { ROOT } from './lib/dist';
import { Report } from './lib/report';

const report = new Report('check:i18n');
const MESSAGES = join(ROOT, 'src', 'i18n', 'messages');
const CONTENT = join(ROOT, 'src', 'content');
const SHARED = ['common', 'tools'];
/** Namespaces only required for page locales (when English has them). */
const PAGE_ONLY = ['core', 'home'];

const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]))].sort().join(',');
const UNSAFE = /<script|javascript:/i;

function readJson(path: string, where: string): unknown {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')); } catch (error) {
    report.error('invalid-json', where, (error as Error).message);
    return undefined;
  }
}

function readCatalog(code: string, ns: string): Record<string, unknown> | null {
  const path = join(MESSAGES, code, `${ns}.json`);
  if (!existsSync(path)) return null;
  const data = readJson(path, `${code}/${ns}.json`);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    if (data !== undefined) report.error('invalid-json', `${code}/${ns}.json`, 'must be a flat object of strings');
    return {};
  }
  return data as Record<string, unknown>;
}

/** Validate one string against its English source. */
function checkValue(where: string, key: string, value: unknown, source: string | undefined): boolean {
  if (typeof value !== 'string') { report.error('non-string', where, `${key} is ${typeof value}`); return false; }
  if (!value.trim()) { report.error('empty-value', where, key); return false; }
  if (UNSAFE.test(value)) report.error('unsafe-markup', where, `${key} contains <script or javascript:`);
  if (source !== undefined && placeholders(value) !== placeholders(source)) {
    report.error('placeholders', where, `${key}: {${placeholders(value)}} ≠ English {${placeholders(source)}}`);
  }
  return true;
}

// ---------------------------------------------------------------- message catalogs
interface Row { code: string; page: boolean; total: number; translated: number; missing: number; extra: number; byNs: Record<string, string> }
const rows: Row[] = [];
const enNamespaces = existsSync(join(MESSAGES, 'en')) ? readdirSync(join(MESSAGES, 'en')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) : [];
for (const ns of SHARED) if (!enNamespaces.includes(ns)) report.error('missing-catalog', `en/${ns}.json`, 'English source catalog missing');

const en: Record<string, Record<string, unknown>> = {};
for (const ns of enNamespaces) {
  en[ns] = readCatalog('en', ns) ?? {};
  for (const [key, value] of Object.entries(en[ns])) checkValue(`en/${ns}.json`, key, value, undefined);
}
const duplicateKeys = new Map<string, string[]>();
for (const ns of enNamespaces) for (const key of Object.keys(en[ns])) duplicateKeys.set(key, [...(duplicateKeys.get(key) ?? []), ns]);
for (const [key, nss] of duplicateKeys) if (nss.length > 1) report.warn('duplicate-key', 'en', `${key} defined in ${nss.join(' and ')} (later namespace wins)`);

const registryCodes = new Set(LANGUAGES.map(l => l.code));
for (const dir of existsSync(MESSAGES) ? readdirSync(MESSAGES, { withFileTypes: true }) : []) {
  if (dir.isDirectory() && !registryCodes.has(dir.name)) report.warn('unknown-language', `messages/${dir.name}`, 'directory is not in assets/languages.js (ignored by the build)');
}

for (const lang of LANGUAGES) {
  if (lang.code === 'en') continue;
  const page = isPageLocale(lang.code);
  const namespaces = [...SHARED, ...(page ? PAGE_ONLY.filter(ns => enNamespaces.includes(ns)) : [])];
  const row: Row = { code: lang.code, page, total: 0, translated: 0, missing: 0, extra: 0, byNs: {} };
  for (const ns of namespaces) {
    const source = en[ns] ?? {};
    const sourceKeys = Object.keys(source);
    const where = `${lang.code}/${ns}.json`;
    const catalog = readCatalog(lang.code, ns);
    row.total += sourceKeys.length;
    if (catalog === null) {
      const required = SHARED.includes(ns);
      (required || page ? report.error.bind(report) : report.warn.bind(report))('missing-catalog', where, 'file missing');
      row.missing += sourceKeys.length;
      row.byNs[ns] = '—';
      continue;
    }
    let ok = 0;
    const missing: string[] = [];
    for (const key of sourceKeys) {
      if (!(key in catalog)) { missing.push(key); continue; }
      if (checkValue(where, key, catalog[key], typeof source[key] === 'string' ? source[key] as string : undefined)) ok++;
    }
    const extra = Object.keys(catalog).filter(k => !(k in source));
    for (const key of extra) report.warn('extra-key', where, `${key} is not in English`);
    if (missing.length) {
      const msg = `${missing.length} missing: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', …' : ''}`;
      (page ? report.error.bind(report) : report.warn.bind(report))('missing-keys', where, msg);
    }
    row.translated += ok; row.missing += missing.length; row.extra += extra.length;
    row.byNs[ns] = sourceKeys.length ? `${Math.floor((ok / sourceKeys.length) * 100)}%` : 'n/a';
  }
  rows.push(row);
}

// ---------------------------------------------------------------- tool content
interface ContentRow { locale: string; complete: number; incomplete: number; missing: number }
const contentRows: ContentRow[] = [];
const toolsDir = join(CONTENT, 'tools');
const enTools = existsSync(join(toolsDir, 'en')) ? readdirSync(join(toolsDir, 'en')).filter(f => f.endsWith('.json')).sort() : [];
const enToolContent = new Map<string, ToolContent>();
for (const file of enTools) {
  const where = `content/tools/en/${file}`;
  const data = readJson(join(toolsDir, 'en', file), where) as ToolContent | undefined;
  if (!data) continue;
  enToolContent.set(file, data);
  for (const field of ['h1', 'intro'] as const) if (typeof data[field] !== 'string' || !data[field].trim()) report.error('content-shape', where, `missing ${field}`);
  if (!data.meta?.title || !data.meta?.description) report.error('content-shape', where, 'missing meta.title/meta.description');
  for (const [key, value] of Object.entries(data.ui ?? {})) checkValue(where, `ui.${key}`, value, undefined);
  if (UNSAFE.test(JSON.stringify(data))) report.error('unsafe-markup', where, 'contains <script or javascript:');
}
for (const locale of PAGE_LOCALES) {
  if (locale === 'en') continue;
  const row: ContentRow = { locale, complete: 0, incomplete: 0, missing: 0 };
  const dir = join(toolsDir, locale);
  const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')) : [];
  for (const file of files) if (!enToolContent.has(file)) report.warn('content-orphan', `content/tools/${locale}/${file}`, 'no English counterpart (ignored)');
  for (const [file, source] of enToolContent) {
    const where = `content/tools/${locale}/${file}`;
    if (!files.includes(file)) { row.missing++; continue; }
    const data = readJson(join(dir, file), where) as ToolContent | undefined;
    if (!data) { row.incomplete++; continue; }
    if (UNSAFE.test(JSON.stringify(data))) report.error('unsafe-markup', where, 'contains <script or javascript:');
    const gaps = toolContentGaps(source, data);
    const extraUi = Object.keys(data.ui ?? {}).filter(k => !(k in (source.ui ?? {})));
    for (const key of extraUi) report.warn('extra-key', where, `ui.${key} is not in English`);
    for (const [key, value] of Object.entries(data.ui ?? {})) {
      const src = source.ui?.[key];
      if (typeof value === 'string' && typeof src === 'string' && value.trim() && placeholders(value) !== placeholders(src)) {
        report.error('placeholders', where, `ui.${key}: {${placeholders(value)}} ≠ English {${placeholders(src)}}`);
      }
    }
    if (gaps.length) {
      row.incomplete++;
      report.warn('content-incomplete', where, `skipped by the build (${gaps.slice(0, 6).join(', ')}${gaps.length > 6 ? ', …' : ''})`);
    } else row.complete++;
  }
  contentRows.push(row);
}

// ---------------------------------------------------------------- homepage content (deep key structure)
function leaves(value: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (Array.isArray(value)) value.forEach((v, i) => leaves(v, `${prefix}[${i}]`).forEach((x, k) => out.set(k, x)));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) leaves(v, prefix ? `${prefix}.${k}` : k).forEach((x, kk) => out.set(kk, x));
  else out.set(prefix, value);
  return out;
}
const homeDir = join(CONTENT, 'home');
const homeStatus: string[] = [];
if (existsSync(join(homeDir, 'en.json'))) {
  const enHome = leaves(readJson(join(homeDir, 'en.json'), 'content/home/en.json'));
  for (const locale of PAGE_LOCALES.filter(l => l !== 'en')) {
    const path = join(homeDir, `${locale}.json`);
    const where = `content/home/${locale}.json`;
    if (!existsSync(path)) { homeStatus.push(`${locale}: missing`); continue; }
    const data = leaves(readJson(path, where));
    const missing = [...enHome.keys()].filter(k => typeof enHome.get(k) === 'string' && (typeof data.get(k) !== 'string' || !String(data.get(k)).trim()));
    const extra = [...data.keys()].filter(k => !enHome.has(k));
    for (const [k, v] of data) {
      if (typeof v === 'string' && UNSAFE.test(v)) report.error('unsafe-markup', where, `${k} contains <script or javascript:`);
      const src = enHome.get(k);
      if (typeof v === 'string' && typeof src === 'string' && v.trim() && placeholders(v) !== placeholders(src)) report.error('placeholders', where, `${k}: {${placeholders(v)}} ≠ English {${placeholders(src)}}`);
    }
    if (extra.length) report.warn('extra-key', where, `${extra.length} keys not in English: ${extra.slice(0, 6).join(', ')}`);
    if (missing.length) report.warn('content-incomplete', where, `${missing.length} missing/empty: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? ', …' : ''}`);
    homeStatus.push(`${locale}: ${missing.length ? `incomplete (${missing.length} missing)` : 'complete'}`);
  }
} else homeStatus.push('content/home/en.json not present');

// ---------------------------------------------------------------- summary table
const pct = (a: number, b: number) => (b ? `${Math.floor((a / b) * 1000) / 10}%` : 'n/a');
const nsCols = [...SHARED, ...PAGE_ONLY.filter(ns => enNamespaces.includes(ns))];
const lines = [
  '',
  `Message catalog coverage vs English (${Object.values(en).reduce((n, c) => n + Object.keys(c).length, 0)} source keys in ${enNamespaces.join(', ') || 'none'}; ${LANGUAGES.length} interface languages)`,
  ['lang', 'type', ...nsCols, 'total', 'missing', 'extra'].map((c, i) => (i < 2 ? c.padEnd(6) : c.padStart(8))).join(' ')
];
for (const r of rows.sort((a, b) => Number(b.page) - Number(a.page) || a.code.localeCompare(b.code))) {
  lines.push([r.code.padEnd(6), (r.page ? 'page' : 'ui').padEnd(6), ...nsCols.map(ns => (r.byNs[ns] ?? '·').padStart(8)),
    pct(r.translated, r.total).padStart(8), String(r.missing).padStart(8), String(r.extra).padStart(8)].join(' '));
}
const complete = rows.filter(r => r.missing === 0).length;
lines.push(`${complete + 1}/${LANGUAGES.length} languages complete (incl. en). "ui" = runtime interface language, "page" = static page locale.`);
lines.push('', `Tool content (${enTools.length} English files): ` + (contentRows.map(r => `${r.locale} ${r.complete} complete / ${r.incomplete} incomplete / ${r.missing} missing`).join('; ') || 'no locales'));
lines.push(`Homepage content: ${homeStatus.join('; ')}`);
report.info(lines.join('\n'));
report.finish();
