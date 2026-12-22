/**
 * Internal link checker for the built site (dist/ or DIST env). Nothing is fetched from the network.
 * Usage: npm run check:links        DIST=.build-tmp/qa npx tsx scripts/check-links.ts
 * Exits 1 on broken internal links/fragments/placeholders; external links are listed for manual review.
 */
import { join, posix } from 'node:path';
import { SITE } from '../src/site/config';
import { distDir, loadHtmlPages, readText, resolveUrlPath, type HtmlPage } from './lib/dist';
import { findTags, idCounts, maskNonMarkup } from './lib/html';
import { Report } from './lib/report';

const DIST = distDir();
const report = new Report('check:links');
const pages = loadHtmlPages(DIST);
const byRel = new Map(pages.map(p => [p.rel, p]));
const ids = new Map<string, Map<string, number>>();
const idsOf = (page: HtmlPage) => ids.get(page.rel) ?? ids.set(page.rel, idCounts(page.html)).get(page.rel)!;

/** Attributes holding URLs, per element. */
const URL_ATTRS: Record<string, string[]> = {
  a: ['href'], area: ['href'], link: ['href'], script: ['src'], img: ['src', 'srcset'], source: ['src', 'srcset'],
  video: ['src', 'poster'], audio: ['src'], track: ['src'], iframe: ['src'], form: ['action'], use: ['href', 'xlink:href']
};
const SKIP_FRAGMENTS = new Set(['', 'main']);
const external = new Map<string, Set<string>>();
const missingTargets = new Set<string>();
let internalCount = 0;

function urlsOf(attr: string, value: string): string[] {
  if (attr !== 'srcset') return [value];
  return value.split(',').map(part => part.trim().split(/\s+/)[0]).filter(Boolean);
}

function checkUrl(page: HtmlPage, tag: string, raw: string): void {
  const where = `${page.rel} <${tag}>`;
  const url = raw.trim();
  if (!url) { if (tag === 'a') report.warn('empty-href', where, 'empty URL'); return; }
  if (/^javascript:/i.test(url)) { report.error('javascript-url', where, url); return; }
  if (/^(mailto|tel|data|blob|sms):/i.test(url)) return;
  if (url.includes('#missing-')) {
    missingTargets.add(url.slice(url.indexOf('#missing-') + 9));
    report.error('missing-placeholder', where, `${url} (link to a page that was not built)`);
    return;
  }

  let pathAndRest: string;
  if (url.startsWith(SITE.url + '/') || url === SITE.url) pathAndRest = url.slice(SITE.url.length) || '/';
  else if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) {
    if (/^https?:|^\/\//i.test(url)) external.set(url, (external.get(url) ?? new Set()).add(page.rel));
    else report.warn('unknown-scheme', where, url);
    return;
  } else pathAndRest = url;

  internalCount++;
  const hashIndex = pathAndRest.indexOf('#');
  const fragment = hashIndex >= 0 ? pathAndRest.slice(hashIndex + 1) : null;
  const beforeHash = hashIndex >= 0 ? pathAndRest.slice(0, hashIndex) : pathAndRest;
  const pathOnly = beforeHash.replace(/\?.*$/, '');

  let target: HtmlPage | undefined;
  if (pathOnly === '') target = page; // same-document fragment / query
  else {
    const absolute = pathOnly.startsWith('/') ? pathOnly : posix.join(posix.dirname(page.urlPath.endsWith('/') ? page.urlPath + 'x' : page.urlPath), pathOnly);
    const resolved = resolveUrlPath(DIST, absolute + (pathOnly.endsWith('/') && !absolute.endsWith('/') ? '/' : ''));
    if (!resolved) { report.error('broken-link', where, `${url} → no file in dist`); return; }
    if (resolved.viaDirectory) report.warn('no-trailing-slash', where, `${url} resolves only via directory redirect; link ${absolute}/`);
    target = byRel.get(resolved.rel);
    if (target?.isRedirect && tag === 'a' && !page.isRedirect) {
      const to = /url=([^"'>\s]+)/i.exec(target.html)?.[1] ?? '?';
      report.warn('redirect-chain', where, `${url} is a legacy redirect stub; link the final URL ${to}`);
    }
  }
  if (fragment !== null && target && !SKIP_FRAGMENTS.has(fragment)) {
    let id = fragment;
    try { id = decodeURIComponent(fragment); } catch { /* keep raw */ }
    if (!idsOf(target).has(id)) report.error('broken-fragment', where, `${url} → #${id} not found in ${target.rel}`);
  }
}

for (const page of pages) {
  const masked = maskNonMarkup(page.html);
  for (const tag of findTags(masked, Object.keys(URL_ATTRS))) {
    if (tag.name === 'link' && /\b(preconnect|dns-prefetch)\b/.test(tag.attrs.rel ?? '')) continue;
    for (const attr of URL_ATTRS[tag.name]) {
      const value = tag.attrs[attr];
      if (value === undefined) continue;
      for (const url of urlsOf(attr, value)) checkUrl(page, tag.name, url);
    }
  }
  // Social images point at our own origin.
  for (const tag of findTags(masked, ['meta'])) {
    const key = (tag.attrs.property ?? tag.attrs.name ?? '').toLowerCase();
    if ((key === 'og:image' || key === 'twitter:image') && tag.attrs.content) checkUrl(page, `meta ${key}`, tag.attrs.content);
  }
  for (const [id, n] of idsOf(page)) if (n > 1) report.warn('duplicate-id', page.rel, `id="${id}" appears ${n} times`);
}

// Web app manifest references.
const manifestText = readText(join(DIST, 'manifest.webmanifest'));
if (manifestText !== null) {
  try {
    const manifest = JSON.parse(manifestText) as { start_url?: string; scope?: string; icons?: { src: string }[]; shortcuts?: { url: string; icons?: { src: string }[] }[] };
    const refs = [manifest.start_url, ...(manifest.icons ?? []).map(i => i.src),
      ...(manifest.shortcuts ?? []).flatMap(s => [s.url, ...(s.icons ?? []).map(i => i.src)])].filter((u): u is string => Boolean(u));
    for (const ref of refs) {
      const path = new URL(ref, SITE.url + '/').pathname;
      if (!resolveUrlPath(DIST, path)) report.error('broken-link', 'manifest.webmanifest', `${ref} → no file in dist`);
    }
  } catch (error) {
    report.error('manifest', 'manifest.webmanifest', `does not parse: ${(error as Error).message}`);
  }
}

const externalList = [...external].sort((a, b) => a[0].localeCompare(b[0]));
report.info(`check:links — ${DIST}\n  ${pages.length} HTML files, ${internalCount} internal URL references checked, ${externalList.length} unique external URLs (not fetched).`);
if (missingTargets.size) report.info(`\nPages linked but not built (${missingTargets.size}): ${[...missingTargets].sort().join(', ')}`);
if (externalList.length) {
  report.info('\nExternal links for manual review:');
  for (const [url, from] of externalList) report.info(`  ${url}  (${from.size} page${from.size > 1 ? 's' : ''}, e.g. ${[...from][0]})`);
}
report.finish();
