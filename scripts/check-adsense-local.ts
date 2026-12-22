/**
 * Local (offline) AdSense readiness guard: ads stay disabled, seller/verification records are intact,
 * and nothing in the build loads or reserves ads. Live HTTP checks: npm run check:adsense:live.
 * Usage: npm run check:adsense        DIST=.build-tmp/qa npx tsx scripts/check-adsense-local.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE } from '../src/site/config';
import { distDir, loadHtmlPages, readText, ROOT, walkFiles, relPosix } from './lib/dist';
import { elementContents, findTags, maskNonMarkup } from './lib/html';
import { Report } from './lib/report';

const PUBLISHER_ID = 'ca-pub-4289587558749574';
const ADS_TXT = 'google.com, pub-4289587558749574, DIRECT, f08c47fec0942fa0';

const DIST = distDir();
const report = new Report('check:adsense');

// ---------------------------------------------------------------- configuration
const configPath = join(ROOT, 'assets', 'ads-config.json');
let config: Record<string, unknown> = {};
try { config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>; } catch (error) {
  report.error('config', 'assets/ads-config.json', `cannot read: ${(error as Error).message}`);
}
if (config.enabled !== false) report.error('config', 'assets/ads-config.json', `enabled must be false (is ${JSON.stringify(config.enabled)})`);
if (config.siteApproved !== false) report.error('config', 'assets/ads-config.json', `siteApproved must be false until Google reports the site Ready (is ${JSON.stringify(config.siteApproved)})`);
if (config.slotId !== '') report.error('config', 'assets/ads-config.json', `slotId must be "" while ads are disabled (is ${JSON.stringify(config.slotId)})`);
if (typeof config.publisherId !== 'string' || !/^ca-pub-\d{16}$/.test(config.publisherId)) report.error('config', 'assets/ads-config.json', `publisherId has invalid format: ${JSON.stringify(config.publisherId)}`);
else if (config.publisherId !== PUBLISHER_ID) report.error('config', 'assets/ads-config.json', `publisherId ${config.publisherId} ≠ expected ${PUBLISHER_ID} (update this check, ads.txt and ADS.md together)`);

// ---------------------------------------------------------------- ads.txt
for (const [label, path] of [['ads.txt (repo root)', join(ROOT, 'ads.txt')], ['dist/ads.txt', join(DIST, 'ads.txt')]] as const) {
  const text = readText(path);
  if (text === null) { report.error('ads-txt', label, 'missing'); continue; }
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  if (lines.length !== 1 || lines[0] !== ADS_TXT) report.error('ads-txt', label, `must contain exactly "${ADS_TXT}" (found ${JSON.stringify(lines)})`);
  if (text.charCodeAt(0) === 0xfeff) report.error('ads-txt', label, 'starts with a UTF-8 BOM');
}

// ---------------------------------------------------------------- robots.txt must not hide ads.txt or block AdSense crawler
const robots = readText(join(DIST, 'robots.txt'));
if (robots !== null) {
  const blocksAll = /user-agent:\s*(\*|mediapartners-google)\s*\n(?:(?!user-agent).*\n)*?\s*disallow:\s*\/\s*$/im.test(robots.replace(/\r/g, '') + '\n');
  if (blocksAll) report.error('robots-txt', 'robots.txt', 'disallows the whole site for * or Mediapartners-Google');
  if (/disallow:\s*\/ads\.txt/i.test(robots)) report.error('robots-txt', 'robots.txt', 'disallows /ads.txt');
}

// ---------------------------------------------------------------- HTML pages
const FORBIDDEN: [string, RegExp][] = [
  ['adsbygoogle.js', /adsbygoogle\.js/i],
  ['pagead2.googlesyndication.com', /pagead2\.googlesyndication\.com/i],
  ['googlesyndication / doubleclick / adservice', /\b(googlesyndication\.com|doubleclick\.net|adservice\.google\.)/i],
  ['fundingchoices (CMP) script', /fundingchoicesmessages\.google\.com/i]
];
const pages = loadHtmlPages(DIST);
let verified = 0;
for (const page of pages) {
  const where = page.rel;
  const masked = maskNonMarkup(page.html);
  const metas = findTags(masked, ['meta']).filter(t => (t.attrs.name ?? '').toLowerCase() === 'google-adsense-account');
  if (metas.length) {
    verified++;
    if (metas.length > 1) report.error('verification-meta', where, 'google-adsense-account meta appears more than once');
    for (const m of metas) if (m.attrs.content !== PUBLISHER_ID) report.error('verification-meta', where, `google-adsense-account content "${m.attrs.content}" ≠ ${PUBLISHER_ID}`);
  } else if (!page.isRedirect && !page.is404) {
    report.warn('verification-meta', where, 'no google-adsense-account meta');
  }

  // Resource URLs and executable inline scripts must never reference ad serving (prose on the
  // advertising/privacy pages may name these hosts, so visible text is not scanned).
  const resourceUrls = findTags(masked, ['script', 'link', 'iframe', 'img', 'source', 'embed', 'object'])
    .map(t => `${t.attrs.src ?? ''} ${t.attrs.href ?? ''} ${t.attrs.data ?? ''}`);
  const inlineCode = elementContents(page.html, 'script')
    .filter(s => !s.attrs.src && !/json/i.test(s.attrs.type ?? '')).map(s => s.content);
  for (const [label, re] of FORBIDDEN) {
    if ([...resourceUrls, ...inlineCode].some(v => re.test(v))) report.error('ad-script', where, `loads or references ${label}`);
  }
  for (const tag of findTags(masked, ['ins', 'div', 'span', 'aside', 'section', 'iframe'])) {
    const cls = tag.attrs.class ?? '';
    if (/\badsbygoogle\b/.test(cls)) report.error('ad-unit', where, `<${tag.name} class="adsbygoogle"> present`);
    if ('data-ad-slot' in tag.attrs || 'data-ad-client' in tag.attrs || 'data-ad-format' in tag.attrs) report.error('ad-unit', where, `<${tag.name}> with data-ad-* attributes present`);
    if (/(^|\s)(ad-slot|ad-unit|ad-container|ad-placeholder|ads-placeholder|advert)(\s|$|__|--)/.test(cls) || 'data-ad-slot-position' in tag.attrs) {
      report.error('ad-placeholder', where, `<${tag.name} class="${cls}"> ad placeholder rendered while ads are disabled`);
    }
  }
}
const home = pages.find(p => p.rel === 'index.html');
if (!home) report.error('verification-meta', 'index.html', 'homepage missing from dist');
else if (!findTags(maskNonMarkup(home.html), ['meta']).some(t => t.attrs.name === 'google-adsense-account' && t.attrs.content === PUBLISHER_ID)) {
  report.error('verification-meta', 'index.html', `homepage lacks <meta name="google-adsense-account" content="${PUBLISHER_ID}">`);
}

// Client bundles must not load ads either (activation requires a reviewed CMP integration).
for (const file of walkFiles(join(DIST, '_app'), f => f.endsWith('.js'))) {
  const text = readFileSync(file, 'utf8');
  for (const [label, re] of FORBIDDEN) if (re.test(text)) report.warn('ad-script-bundle', relPosix(DIST, file), `bundle contains ${label}; verify it is unreachable while enabled=false`);
}

// ---------------------------------------------------------------- service worker
const swPath = ['sw.js', 'service-worker.js'].map(f => join(DIST, f)).find(p => readText(p) !== null);
if (swPath) {
  const sw = readFileSync(swPath, 'utf8');
  const where = relPosix(DIST, swPath);
  // Precache list = string array of root-relative URLs that includes hashed /_app/ assets. ads.txt may
  // appear in an exclusion rule (allowed) but never in a list of URLs to cache.
  const precacheLists = [...sw.matchAll(/\[\s*(?:(["'`])\/[^"'`]*\1\s*,\s*)+(["'`])\/[^"'`]*\2\s*,?\s*\]/g)]
    .map(m => m[0]).filter(list => /["'`]\/_app\//.test(list));
  if (precacheLists.some(list => /["'`]\/ads\.txt["'`]/.test(list))) report.error('service-worker', where, 'ads.txt is in a precache URL list (it must always be served fresh by the host)');
  if (!/ads\\?\.txt/.test(sw)) report.warn('service-worker', where, 'no explicit ads.txt exclusion found; ensure the fetch handler never serves ads.txt from cache');
  const origins = [...sw.matchAll(/https?:\/\/[a-z0-9.-]+(?::\d+)?/gi)].map(m => m[0])
    .filter(o => o !== SITE.url && !/^https?:\/\/(www\.)?w3\.org$/i.test(o));
  for (const origin of new Set(origins)) report.error('service-worker', where, `references cross-origin URL ${origin} (SW must only cache same-origin assets)`);
  if (!/origin/.test(sw)) report.warn('service-worker', where, 'no origin check found; make sure the fetch handler ignores cross-origin requests');
} else {
  report.info('No service worker in dist (skipped SW checks).');
}

report.info(`check:adsense — ${DIST}\n  config enabled=${String(config.enabled)} siteApproved=${String(config.siteApproved)} slotId=${JSON.stringify(config.slotId)}; ${pages.length} HTML files, ${verified} with verification meta.\n  Note: these checks cannot confirm Google's crawl, review or approval.`);
report.finish();
