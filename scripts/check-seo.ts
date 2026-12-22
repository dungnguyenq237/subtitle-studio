/**
 * Static SEO checks over the built site (dist/ or DIST env).
 * Usage: npm run check:seo        DIST=.build-tmp/qa npx tsx scripts/check-seo.ts
 * Exits 1 on errors; warnings are printed but do not fail.
 */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { SITE } from '../src/site/config';
import { PAGE_LOCALES } from '../src/i18n/locales';
import { distDir, loadHtmlPages, readText, resolveUrlPath, type HtmlPage } from './lib/dist';
import { elementContents, findTags, mainHtml, maskNonMarkup, visibleText, wordCount } from './lib/html';
import { Report } from './lib/report';
import { INLINE_HEAD_SCRIPT, INLINE_SCRIPT_HASH } from './lib/csp';

const DIST = distDir();
const report = new Report('check:seo');
const MIN_WORDS = Number(process.env.SEO_MIN_WORDS || 150);
const pages = loadHtmlPages(DIST);
const byUrl = new Map(pages.map(p => [p.urlPath, p]));

const checked = pages.filter(p => !p.isRedirect && !p.is404);
const indexable = checked.filter(p => !p.noindex);
const hreflangValues = new Set<string>([...PAGE_LOCALES, 'x-default']);

/** SITE.url + path → path, or null when the URL is not on the canonical origin. */
function sitePath(url: string): string | null {
  if (!url.startsWith(SITE.url + '/')) return null;
  return url.slice(SITE.url.length).replace(/[?#].*$/, '');
}

function canonicalOf(page: HtmlPage): string | null {
  const links = page.head.links.filter(l => (l.attrs.rel ?? '').toLowerCase().split(/\s+/).includes('canonical'));
  return links.length ? links[0].attrs.href ?? '' : null;
}

function alternatesOf(page: HtmlPage): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of page.head.links) {
    if ((l.attrs.rel ?? '').toLowerCase() !== 'alternate' || !l.attrs.hreflang) continue;
    if (out.has(l.attrs.hreflang)) report.error('hreflang-duplicate', page.rel, `hreflang="${l.attrs.hreflang}" listed twice`);
    out.set(l.attrs.hreflang, l.attrs.href ?? '');
  }
  return out;
}

const isCjk = (lang: string) => /^(ja|zh|ko|yue|wuu)\b/.test(lang);

// ---------------------------------------------------------------- per page
const titles = new Map<string, string[]>();
const descriptions = new Map<string, string[]>();
const textHashes = new Map<string, string[]>();
const pageAlternates = new Map<string, Map<string, string>>();

for (const page of checked) {
  const where = page.rel;
  const { head } = page;
  const masked = maskNonMarkup(page.html);
  const lang = head.htmlAttrs.lang ?? '';

  // <html lang dir>
  if (!lang) report.error('html-lang', where, '<html> has no lang attribute');
  if (!head.htmlAttrs.dir) report.error('html-dir', where, '<html> has no dir attribute');

  // <h1>
  const h1 = findTags(masked, ['h1']).length;
  if (h1 !== 1) report.error('h1', where, `expected exactly one <h1>, found ${h1}`);

  // <title>
  const title = head.title ?? '';
  const titleMax = isCjk(lang) ? 40 : 65;
  if (!title) report.error('title', where, 'missing or empty <title>');
  else if ([...title].length > titleMax) report.warn('title-length', where, `title is ${[...title].length} chars (> ${titleMax}): "${title}"`);

  // meta description
  const descs = head.metaName.get('description') ?? [];
  const desc = (descs[0] ?? '').trim();
  const [dMin, dMax] = isCjk(lang) ? [40, 120] : [70, 170];
  if (descs.length !== 1) report.error('description', where, `expected one meta description, found ${descs.length}`);
  if (!desc) report.error('description', where, 'empty meta description');
  else if ([...desc].length < dMin || [...desc].length > dMax) report.warn('description-length', where, `description is ${[...desc].length} chars (recommended ${dMin}–${dMax})`);

  // canonical
  const canonical = canonicalOf(page);
  const expectedCanonical = SITE.url + page.urlPath;
  // noindex utility pages (offline) only get warnings for canonical/OG problems.
  const fail = page.noindex ? report.warn.bind(report) : report.error.bind(report);
  if (canonical === null) fail('canonical', where, 'missing <link rel="canonical">');
  else if (!/^https:\/\//.test(canonical)) report.error('canonical', where, `canonical is not an absolute https URL: ${canonical}`);
  else if (canonical !== expectedCanonical) fail('canonical', where, `canonical ${canonical} ≠ ${expectedCanonical}`);

  // robots
  if (!head.metaName.get('robots')?.length) report.error('robots-meta', where, 'missing <meta name="robots">');

  // Open Graph
  for (const prop of ['og:title', 'og:description', 'og:url']) {
    const v = head.metaProperty.get(prop)?.[0];
    if (!v) fail('open-graph', where, `missing ${prop}`);
  }
  const ogUrl = head.metaProperty.get('og:url')?.[0];
  if (ogUrl && canonical && ogUrl !== canonical) report.error('open-graph', where, `og:url ${ogUrl} ≠ canonical ${canonical}`);

  // JSON-LD
  const ldBlocks = elementContents(page.html, 'script').filter(s => (s.attrs.type ?? '').toLowerCase() === 'application/ld+json');
  if (!ldBlocks.length && !page.noindex) report.warn('json-ld', where, 'no JSON-LD block');
  for (const block of ldBlocks) {
    try {
      const data = JSON.parse(block.content) as unknown;
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (!item || typeof item !== 'object' || !('@context' in item)) report.error('json-ld', where, 'JSON-LD item without @context');
      }
      checkLdUrls(data, where);
    } catch (error) {
      report.error('json-ld', where, `JSON-LD does not parse: ${(error as Error).message}`);
    }
  }

  // Executable inline scripts must match the hashed bootstrap so the documented CSP stays valid.
  for (const s of elementContents(page.html, 'script')) {
    const type = (s.attrs.type ?? '').toLowerCase();
    if (s.attrs.src || type === 'application/ld+json' || type === 'application/json') continue;
    if (s.content !== INLINE_HEAD_SCRIPT) report.error('csp-inline-script', where, `inline script differs from INLINE_HEAD_SCRIPT (CSP hash ${INLINE_SCRIPT_HASH} would block it)`);
  }
  if (/\son[a-z]+\s*=\s*["']/i.test(masked.replace(/<(pre|code|textarea)\b[\s\S]*?<\/\1>/gi, ''))) report.error('csp-inline-handler', where, 'inline event handler attribute (blocked by CSP)');
  if (/<style\b/i.test(masked)) report.warn('csp-inline-style', where, '<style> element (blocked by style-src \'self\')');
  if (/\sstyle\s*=\s*["']/i.test(masked)) report.warn('csp-inline-style', where, 'style="" attribute (blocked by style-src \'self\')');

  // hreflang
  const alternates = alternatesOf(page);
  pageAlternates.set(page.urlPath, alternates);
  if (alternates.size) {
    for (const [hl, href] of alternates) {
      if (!hreflangValues.has(hl)) report.error('hreflang-value', where, `unexpected hreflang "${hl}" (page locales: ${PAGE_LOCALES.join(', ')})`);
      const path = sitePath(href);
      if (!path) { report.error('hreflang-target', where, `alternate ${hl} is not on ${SITE.url}: ${href}`); continue; }
      const target = byUrl.get(path);
      if (!target) report.error('hreflang-target', where, `alternate ${hl} → ${path} does not exist in dist`);
      else if (target.noindex || target.isRedirect) report.error('hreflang-target', where, `alternate ${hl} → ${path} is noindex/redirect`);
    }
    const selfEntry = [...alternates].find(([, href]) => href === canonical);
    if (!selfEntry) report.error('hreflang-self', where, 'alternates do not include this page (self-reference)');
    else if (selfEntry[0] !== 'x-default' && selfEntry[0] !== lang) report.error('hreflang-self', where, `self hreflang "${selfEntry[0]}" ≠ <html lang="${lang}">`);
    if (!alternates.has('x-default')) report.error('hreflang-x-default', where, 'alternates have no x-default');
  }

  // indexable-only: thin content, uniqueness
  if (!page.noindex) {
    const text = visibleText(mainHtml(page.html));
    const words = wordCount(text);
    if (words < MIN_WORDS) report.warn('thin-content', where, `~${words} words of visible main text (< ${MIN_WORDS})`);
    if (title) titles.set(title, [...(titles.get(title) ?? []), where]);
    if (desc) descriptions.set(desc, [...(descriptions.get(desc) ?? []), where]);
    if (text) {
      const hash = createHash('sha256').update(text.toLowerCase()).digest('hex');
      textHashes.set(hash, [...(textHashes.get(hash) ?? []), where]);
    }
  }
}

function checkLdUrls(node: unknown, where: string): void {
  if (Array.isArray(node)) { node.forEach(n => checkLdUrls(n, where)); return; }
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    if ((key === 'url' || key === 'item') && typeof value === 'string' && value.startsWith(SITE.url + '/')) {
      const path = sitePath(value)!;
      if (!resolveUrlPath(DIST, path)) report.error('json-ld-url', where, `${key} ${value} does not exist in dist`);
    } else if (typeof value === 'object') checkLdUrls(value, where);
  }
}

// hreflang reciprocity: every alternate must list this page back, with the same set.
for (const page of checked) {
  const alternates = pageAlternates.get(page.urlPath);
  if (!alternates?.size) continue;
  const canonical = canonicalOf(page);
  for (const [hl, href] of alternates) {
    const path = sitePath(href);
    if (!path || path === page.urlPath || hl === 'x-default') continue;
    const back = pageAlternates.get(path);
    if (!back?.size) { if (byUrl.has(path)) report.error('hreflang-reciprocal', page.rel, `${path} has no hreflang alternates (no return link)`); continue; }
    if (![...back.values()].includes(canonical ?? '')) report.error('hreflang-reciprocal', page.rel, `${path} does not link back to ${canonical}`);
    const a = [...alternates].map(e => e.join('=')).sort().join(' ');
    const b = [...back].map(e => e.join('=')).sort().join(' ');
    if (a !== b) report.warn('hreflang-set', page.rel, `alternate set differs from ${path}`);
  }
}

// duplicates
for (const [title, where] of titles) if (where.length > 1) report.error('duplicate-title', where.join(', '), `"${title}"`);
for (const [desc, where] of descriptions) if (where.length > 1) report.warn('duplicate-description', where.join(', '), `"${desc.slice(0, 80)}…"`);
for (const [, where] of textHashes) if (where.length > 1) report.error('duplicate-content', where.join(', '), 'identical visible main text');

// ---------------------------------------------------------------- sitemap.xml
const sitemap = readText(join(DIST, 'sitemap.xml'));
const sitemapPaths = new Set<string>();
if (sitemap === null) report.error('sitemap', 'sitemap.xml', 'missing');
else {
  if (!/^\s*<\?xml[^>]*\?>/.test(sitemap)) report.error('sitemap', 'sitemap.xml', 'missing XML declaration');
  if (!/<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(sitemap)) report.error('sitemap', 'sitemap.xml', 'missing <urlset> with sitemap namespace');
  if (!/<\/urlset>\s*$/.test(sitemap)) report.error('sitemap', 'sitemap.xml', 'missing closing </urlset>');
  const opens = (sitemap.match(/<url>/g) ?? []).length, closes = (sitemap.match(/<\/url>/g) ?? []).length;
  if (opens !== closes) report.error('sitemap', 'sitemap.xml', `unbalanced <url> elements (${opens} open, ${closes} close)`);
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(sitemap)) report.error('sitemap', 'sitemap.xml', 'unescaped & in XML');
  const today = new Date().toISOString().slice(0, 10);
  for (const [, body] of sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>([^<]*)<\/loc>/.exec(body)?.[1]?.trim() ?? '';
    const lastmod = /<lastmod>([^<]*)<\/lastmod>/.exec(body)?.[1]?.trim();
    const where = `sitemap.xml ${loc || '(no loc)'}`;
    const path = sitePath(loc);
    if (!path) { report.error('sitemap-loc', where, `<loc> is not an absolute URL on ${SITE.url}`); continue; }
    if (sitemapPaths.has(path)) report.error('sitemap-loc', where, 'duplicate <loc>');
    sitemapPaths.add(path);
    const page = byUrl.get(path);
    if (!page) report.error('sitemap-loc', where, 'no such page in dist');
    else if (page.noindex || page.isRedirect || page.is404) report.error('sitemap-noindex', where, 'noindex/redirect/404 page listed in sitemap');
    if (lastmod === undefined) report.warn('sitemap-lastmod', where, 'no <lastmod>');
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod) || Number.isNaN(Date.parse(lastmod))) report.error('sitemap-lastmod', where, `lastmod "${lastmod}" is not YYYY-MM-DD`);
    else if (lastmod > today) report.warn('sitemap-lastmod', where, `lastmod ${lastmod} is in the future`);
    // sitemap alternates must agree with the page's hreflang links
    const smAlts = new Map([...body.matchAll(/<xhtml:link\b[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)].map(m => [m[1], m[2]]));
    const pageAlts = pageAlternates.get(path) ?? new Map<string, string>();
    const s = (m: Map<string, string>) => [...m].map(e => e.join('=')).sort().join(' ');
    if (page && s(smAlts) !== s(pageAlts)) report.error('sitemap-alternates', where, 'xhtml:link alternates differ from the page\'s hreflang links');
  }
  for (const page of indexable) if (!sitemapPaths.has(page.urlPath)) report.error('sitemap-missing', page.rel, `indexable page ${page.urlPath} not in sitemap.xml`);
}

// ---------------------------------------------------------------- robots.txt
const robots = readText(join(DIST, 'robots.txt'));
if (robots === null) report.error('robots-txt', 'robots.txt', 'missing');
else {
  const lines = robots.replace(/\r/g, '').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  const sitemaps = lines.filter(l => /^sitemap:/i.test(l)).map(l => l.slice(8).trim());
  if (!sitemaps.includes(`${SITE.url}/sitemap.xml`)) report.error('robots-txt', 'robots.txt', `no "Sitemap: ${SITE.url}/sitemap.xml" line (found: ${sitemaps.join(', ') || 'none'})`);
  // Evaluate rules that apply to all agents and to Googlebot (longest match wins; Allow wins ties).
  const groups = robotsGroups(lines);
  const assets = [...new Set(pages.flatMap(p => findTags(maskNonMarkup(p.html), ['link', 'script'])
    .map(t => t.attrs.href ?? t.attrs.src ?? '').filter(u => u.startsWith('/_app/'))))].slice(0, 50);
  if (!assets.length) assets.push('/_app/main.css', '/_app/app.js');
  for (const agent of ['*', 'googlebot']) {
    const rules = groups.get(agent) ?? groups.get('*') ?? [];
    for (const asset of assets) if (!robotsAllowed(rules, asset)) report.error('robots-txt', 'robots.txt', `${agent} is disallowed from ${asset} (CSS/JS must be crawlable)`);
    for (const page of indexable) if (!robotsAllowed(rules, page.urlPath)) report.error('robots-txt', 'robots.txt', `${agent} is disallowed from indexable page ${page.urlPath}`);
  }
}

function robotsGroups(lines: string[]): Map<string, { allow: boolean; path: string }[]> {
  const groups = new Map<string, { allow: boolean; path: string }[]>();
  let agents: string[] = [], inRules = false;
  for (const line of lines) {
    const [rawKey, ...rest] = line.split(':');
    const key = rawKey.trim().toLowerCase(), value = rest.join(':').trim();
    if (key === 'user-agent') {
      if (inRules) { agents = []; inRules = false; }
      agents.push(value.toLowerCase());
      for (const a of agents) if (!groups.has(a)) groups.set(a, []);
    } else if (key === 'allow' || key === 'disallow') {
      inRules = true;
      if (value) for (const a of agents) groups.get(a)!.push({ allow: key === 'allow', path: value });
    }
  }
  return groups;
}

function robotsAllowed(rules: { allow: boolean; path: string }[], path: string): boolean {
  let best: { allow: boolean; len: number } | null = null;
  for (const rule of rules) {
    const pattern = '^' + rule.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$');
    if (!new RegExp(pattern).test(path)) continue;
    const len = rule.path.length;
    if (!best || len > best.len || (len === best.len && rule.allow)) best = { allow: rule.allow, len };
  }
  return best?.allow ?? true;
}

report.info(`check:seo — ${DIST}\n  ${pages.length} HTML files: ${checked.length} checked (${indexable.length} indexable), ${pages.filter(p => p.isRedirect).length} redirect stubs skipped, ${pages.filter(p => p.is404).length} 404 skipped; ${sitemapPaths.size} sitemap URLs; canonical origin ${SITE.url}`);
report.finish();
