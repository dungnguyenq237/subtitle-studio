/**
 * Static site build: bundles client code with esbuild, renders every page module into dist/,
 * writes sitemap, robots, ads.txt, runtime i18n catalogs, legacy redirect stubs, then runs plugins.
 * Usage: tsx src/build/build.ts   (OUT_DIR env overrides dist/, SITE_URL overrides canonical origin)
 */
import { build as esbuild, type Metafile } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SITE } from '../site/config';
import { LEGACY_REDIRECTS } from '../site/routes';
import { PAGE_LOCALES, LANGUAGES, localizePath, type PageLocale } from '../i18n/locales';
import { createTranslator, loadMessages, SHARED_NAMESPACES } from './i18n';
import { renderDocument, type AssetInfo } from './layout';
import { ADS_TXT_LINE, validateAdsConfig } from './adsense';
import { escapeHtml } from './html';
import type { PageContext, PageDef, PageModule } from './types';

const ROOT = process.cwd();
const OUT = resolve(ROOT, process.env.OUT_DIR || 'dist');
const APP_DIR = join(OUT, '_app');
const started = Date.now();
const STRICT = process.argv.includes('--strict');
/** Hosts with server-side 301 rules (Render) must not have files at legacy paths, or the rules never fire. */
const LEGACY_STUBS = !process.argv.includes('--no-legacy-stubs') && process.env.LEGACY_STUBS !== '0';
const missingLinks = new Set<string>();

function walk(dir: string, filter: (f: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[])
    .map(f => join(dir, f)).filter(f => statSync(f).isFile() && filter(f)).sort();
}

const toUrl = (file: string) => '/' + relative(OUT, file).split('\\').join('/');

async function bundle(): Promise<AssetInfo> {
  const entryFiles = walk(join(ROOT, 'src', 'client', 'entries'), f => f.endsWith('.ts'));
  const workerFiles = walk(join(ROOT, 'src', 'workers'), f => f.endsWith('.worker.ts'));
  const cssEntry = join(ROOT, 'src', 'styles', 'main.css');
  const common = {
    bundle: true, minify: true, sourcemap: false, target: ['es2022', 'safari16'], metafile: true,
    outdir: APP_DIR, assetNames: 'fonts/[name]-[hash]', loader: { '.woff2': 'file' as const },
    legalComments: 'linked' as const, logLevel: 'warning' as const, define: { 'process.env.NODE_ENV': '"production"' }
  };
  const main = await esbuild({
    ...common, entryPoints: [...entryFiles, cssEntry], format: 'esm', splitting: true,
    entryNames: '[name]-[hash]', chunkNames: 'chunks/[name]-[hash]'
  });
  const workers = await esbuild({
    ...common, entryPoints: workerFiles, format: 'esm', splitting: false, entryNames: 'workers/[name]-[hash]'
  });
  const info: AssetInfo = { css: [], entries: {}, preload: [], workers: {} };
  const outputs = (meta: Metafile) => Object.entries(meta.outputs).map(([file, out]) => ({ file: resolve(ROOT, file), out }));
  for (const { file, out } of outputs(main.metafile!)) {
    if (!out.entryPoint) continue;
    const entry = resolve(ROOT, out.entryPoint);
    if (entry === cssEntry) { info.css.push(toUrl(file)); continue; }
    if (!file.endsWith('.js')) continue;
    const name = entry.split(/[\\/]/).pop()!.replace(/\.ts$/, '');
    info.entries[name] = { js: toUrl(file), css: out.cssBundle ? [toUrl(resolve(ROOT, out.cssBundle))] : [] };
  }
  for (const { file, out } of outputs(workers.metafile!)) {
    if (!out.entryPoint || !file.endsWith('.js')) continue;
    const name = resolve(ROOT, out.entryPoint).split(/[\\/]/).pop()!.replace(/\.worker\.ts$/, '');
    info.workers[name] = toUrl(file);
  }
  // Preload the Latin interface font only (other subsets load on demand via unicode-range).
  info.preload = walk(join(APP_DIR, 'fonts'), f => /inter-latin-wght-normal-.*\.woff2$/.test(f)).map(toUrl);
  info.preloadByLocale = { vi: walk(join(APP_DIR, 'fonts'), f => /inter-vietnamese-wght-normal-.*\.woff2$/.test(f)).map(toUrl) };
  return info;
}

async function loadPages(): Promise<PageDef[]> {
  const files = walk(join(ROOT, 'src', 'pages'), f => f.endsWith('.ts') && !f.endsWith('.d.ts') && !/[\\/]_/.test(relative(join(ROOT, 'src', 'pages'), f)));
  const pages: PageDef[] = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(file).href) as Partial<PageModule>;
    if (!mod.pages) continue;
    const defs = typeof mod.pages === 'function' ? await mod.pages() : mod.pages;
    pages.push(...defs);
  }
  const ids = new Set<string>(), paths = new Set<string>();
  for (const p of pages) {
    if (ids.has(p.id)) throw new Error(`Duplicate page id ${p.id}`);
    if (paths.has(p.path)) throw new Error(`Duplicate page path ${p.path}`);
    if (!/^\/([a-z0-9-]+\/)*$/.test(p.path)) throw new Error(`Invalid path ${p.path} (${p.id})`);
    ids.add(p.id); paths.add(p.path);
  }
  return pages;
}

const gitDates = new Map<string, string | null>();
function gitDate(file: string): string | null {
  if (gitDates.has(file)) return gitDates.get(file)!;
  let date: string | null = null;
  try { date = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim() || null; } catch { /* not a git checkout */ }
  gitDates.set(file, date);
  return date;
}
function lastmodOf(def: PageDef): string {
  if (def.lastmod) return def.lastmod;
  const dates = (def.sources ?? []).map(gitDate).filter((d): d is string => Boolean(d)).sort();
  return dates.at(-1) ?? new Date().toISOString().slice(0, 10);
}

function writeFile(path: string, content: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

async function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const rootAdsTxt = readFileSync(join(ROOT, 'ads.txt'), 'utf8');
  validateAdsConfig(rootAdsTxt);

  const assets = await bundle();
  const pages = await loadPages();
  const byId = new Map(pages.map(p => [p.id, p]));

  // Static files
  if (existsSync(join(ROOT, 'public'))) cpSync(join(ROOT, 'public'), OUT, { recursive: true });
  for (const legacy of ['assets/examples', 'assets/favicon.svg']) if (existsSync(join(ROOT, legacy))) cpSync(join(ROOT, legacy), join(OUT, legacy), { recursive: true });

  // Every path that will exist, so localized links to untranslated pages can fall back to English.
  const existingPaths = new Set(pages.flatMap(p => p.locales.map(l => localizePath(p.path, l))));
  const localeLink = new RegExp(`(href=")/(${PAGE_LOCALES.filter(l => l !== 'en').join('|')})(/[^"#?]*)`, 'g');
  const plainLink = /(href=")(\/[^"#?]*)/g;
  const prefixed = new RegExp(`^/(${PAGE_LOCALES.join('|')})/`);
  const fixLocaleLinks = (doc: string, pageLocale: PageLocale) => doc
    // Localized link to a page that is not translated yet → English page.
    .replace(localeLink, (match, prefix: string, locale: string, rest: string) =>
      existingPaths.has(`/${locale}${rest}`) || !existingPaths.has(rest) ? match : `${prefix}${rest}`)
    // On localized pages, plain links to pages that exist in this locale → localized page.
    .replace(plainLink, (match, prefix: string, path: string) =>
      pageLocale === 'en' || prefixed.test(path) || !existingPaths.has(`/${pageLocale}${path}`) ? match : `${prefix}/${pageLocale}${path}`);

  const sitemap: { loc: string; lastmod: string; alternates: Partial<Record<PageLocale, string>> }[] = [];
  let count = 0;
  for (const def of pages) {
    const alternates: Partial<Record<PageLocale, string>> = {};
    for (const l of PAGE_LOCALES) if (def.locales.includes(l)) alternates[l] = localizePath(def.path, l);
    for (const locale of def.locales) {
      const path = localizePath(def.path, locale);
      const t = createTranslator(locale);
      const ctx: PageContext = {
        locale, t, site: SITE, pageId: def.id, path,
        absolute: p => SITE.url + p,
        hasPage: (id, l = locale) => byId.get(id)?.locales.includes(l) ?? false,
        link: id => {
          const target = byId.get(id);
          if (!target) {
            missingLinks.add(`${id} (from ${def.id})`);
            return '#missing-' + id;
          }
          return localizePath(target.path, target.locales.includes(locale) ? locale : 'en');
        }
      };
      const page = def.render(ctx);
      const messages = { ...loadMessages('en', ['common', 'core']), ...loadMessages(locale, ['common', 'core']), ...(page.messages ?? {}) };
      const doc = fixLocaleLinks(renderDocument({ def, page, ctx, assets, alternates, messages }), locale);
      writeFile(join(OUT, path, 'index.html'), doc);
      count++;
      if (def.sitemap !== false && !/noindex/.test(page.robots ?? '')) sitemap.push({ loc: SITE.url + path, lastmod: lastmodOf(def), alternates: Object.keys(alternates).length > 1 ? alternates : {} });
    }
  }

  // Runtime catalogs for all 38 interface languages (shared namespaces only).
  const enShared = loadMessages('en', SHARED_NAMESPACES);
  for (const lang of LANGUAGES) {
    const own = loadMessages(lang.code, SHARED_NAMESPACES);
    const catalog = Object.fromEntries(Object.keys(enShared).filter(k => typeof own[k] === 'string').map(k => [k, own[k]]));
    writeFile(join(OUT, 'i18n', `${lang.code}.json`), JSON.stringify(catalog));
  }

  // Legacy URL stubs (immediate refresh + canonical). Configure 301s on the host too (DEPLOYMENT.md).
  for (const [from, to] of LEGACY_STUBS ? Object.entries(LEGACY_REDIRECTS) : []) {
    const target = SITE.url + to;
    writeFile(join(OUT, from), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${escapeHtml(target)}"><meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0; url=${escapeHtml(to)}"></head><body><p>This page moved to <a href="${escapeHtml(to)}">${escapeHtml(target)}</a>.</p></body></html>\n`);
  }

  // Sitemap with reciprocal hreflang alternates.
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...sitemap.map(u => {
      const alts = Object.entries(u.alternates).map(([l, p]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE.url}${p}"/>`);
      if (alts.length) alts.push(`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url}${u.alternates.en}"/>`);
      return `<url><loc>${escapeHtml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod>${alts.join('')}</url>`;
    }), '</urlset>', ''].join('\n');
  writeFile(join(OUT, 'sitemap.xml'), xml);
  writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
  writeFile(join(OUT, 'ads.txt'), ADS_TXT_LINE + '\n');

  // Plugins (PWA, OG image, headers…): src/build/plugins/*.ts default export (ctx) => void
  for (const file of walk(join(ROOT, 'src', 'build', 'plugins'), f => f.endsWith('.ts') && !/[\\/]_[^\\/]*$/.test(f))) {
    const mod = await import(pathToFileURL(file).href) as { default?: (c: unknown) => unknown };
    if (typeof mod.default === 'function') await mod.default({ outDir: OUT, assets, pages, site: SITE, root: ROOT });
  }

  // Render's v1 build copies root index.html into dist after `npm test`; keep the root copy identical
  // to the generated homepage so that legacy pipeline still publishes v2 (see DEPLOYMENT.md).
  if (OUT === resolve(ROOT, 'dist') && !process.env.SKIP_ROOT_MIRROR) {
    writeFileSync(join(ROOT, 'index.html'), readFileSync(join(OUT, 'index.html')));
  }

  if (missingLinks.size) {
    const message = `Links to missing pages:\n  ${[...missingLinks].join('\n  ')}`;
    if (STRICT) throw new Error(message);
    console.warn('[build] ' + message);
  }
  console.log(`Built ${count} pages, ${Object.keys(assets.entries).length} client entries, ${Object.keys(assets.workers).length} workers → ${relative(ROOT, OUT) || OUT} in ${Date.now() - started} ms`);
}

main().catch(error => { console.error(error); process.exit(1); });
