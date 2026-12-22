/**
 * PWA output: dist/manifest.webmanifest, dist/offline/index.html and dist/sw.js.
 *
 * Service worker policy (generated below):
 * - Versioned precache (hash of every precached URL + its bytes + the worker template): /, /offline/,
 *   hashed /_app/ JS/CSS, Latin fonts, favicon, icons, manifest.
 * - Navigations: network-first (navigation preload, 5 s timeout when a cached copy exists) → cached page →
 *   offline page. Successful same-origin HTML responses are kept in a bounded pages cache (60 entries).
 * - /_app/ (content-hashed, immutable): cache-first, bounded runtime cache.
 * - Other same-origin static GETs (icons, i18n catalogs, examples): stale-while-revalidate, bounded.
 * - Never handled/cached: non-GET, cross-origin (ads, analytics, CDNs), non-http(s) schemes (blob:, data:),
 *   Range requests (media), ads.txt, robots.txt, sitemap.xml, sw.js, opaque/error/no-store responses.
 * - New versions wait; the page shows an update toast and posts {type:'SKIP_WAITING'} on request.
 * User files are never fetched over the network (FileReader/blob URLs), so they can never enter a cache.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { html } from '../html';
import { icon } from '../icons';
import { HELP_LINKS, enT, linkList, pathOf, renderUtilityPage, writeOut, type PluginContext } from './not-found';

export const ICONS = {
  favicon: '/favicon.svg',
  favicon32: '/icons/favicon-32.png',
  icon192: '/icons/icon-192.png',
  icon512: '/icons/icon-512.png',
  maskable512: '/icons/icon-maskable-512.png',
  appleTouch: '/icons/apple-touch-icon.png'
} as const;

export const OFFLINE_PATH = '/offline/';
export const PAGE_CACHE_LIMIT = 60;
export const ASSET_CACHE_LIMIT = 200;
export const RUNTIME_CACHE_LIMIT = 80;
/** Larger /_app/ files (future models, wasm) are cached on first use instead of precached. */
export const PRECACHE_MAX_FILE_BYTES = 512 * 1024;
/** Paths that must always come from the network (crawler/seller files, the worker itself). */
export const NEVER_CACHE = ['/ads.txt', '/robots.txt', '/sitemap.xml', '/sw.js'];

export function buildManifest(ctx: PluginContext): Record<string, unknown> {
  const shortcuts = [
    { id: 'tool:subtitle-editor', name: 'Subtitle Editor' },
    { id: 'tool:subtitle-converter', name: 'Subtitle Converter' },
    { id: 'tool:subtitle-sync', name: 'Subtitle Sync' }
  ].flatMap(s => {
    const url = pathOf(ctx.pages, s.id);
    return url ? [{ name: s.name, url, icons: [{ src: ICONS.icon192, sizes: '192x192', type: 'image/png' }] }] : [];
  });
  return {
    id: '/',
    name: 'Subtitle Studio',
    short_name: 'Subtitles',
    description: 'Edit, convert and sync subtitles in your browser. Free and private: files never leave your device.',
    lang: 'en',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: ctx.site.themeColor.light,
    background_color: ctx.site.themeColor.light,
    categories: ['productivity', 'utilities'],
    icons: [
      { src: ICONS.icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: ICONS.icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: ICONS.maskable512, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    ...(shortcuts.length ? { shortcuts } : {})
  };
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[]).map(f => join(dir, f)).filter(f => statSync(f).isFile()).sort();
}

/** Precached URLs that exist in outDir. Non-Latin font subsets are cached on first use instead. */
export function precacheList(outDir: string): string[] {
  const toUrl = (file: string) => '/' + relative(outDir, file).split('\\').join('/');
  const app = walk(join(outDir, '_app')).filter(f => statSync(f).size <= PRECACHE_MAX_FILE_BYTES).map(toUrl).filter(u =>
    /\.(js|css)$/.test(u) || (/\.woff2$/.test(u) && /-latin-(?!ext)/.test(u)));
  const fixed = ['/', OFFLINE_PATH, '/manifest.webmanifest', ...Object.values(ICONS)];
  const exists = (url: string) => existsSync(join(outDir, url.endsWith('/') ? url + 'index.html' : url));
  return [...new Set([...fixed, ...app])].filter(exists);
}

export function cacheVersion(outDir: string, urls: string[], template: string): string {
  const hash = createHash('sha256');
  hash.update(template);
  for (const url of urls) {
    hash.update(url + '\0');
    hash.update(readFileSync(join(outDir, url.endsWith('/') ? url + 'index.html' : url)));
  }
  return hash.digest('hex').slice(0, 12);
}

/**
 * Service worker body. Plain ES2020, no imports. CONFIG is injected as JSON.
 * Exposes pure helpers (strategyFor, isCacheableResponse) for unit tests.
 */
export const SW_TEMPLATE = String.raw`
const PREFIX = 'subtitle-studio-';
const PRECACHE = PREFIX + 'precache-' + CONFIG.version;
const ASSETS = PREFIX + 'assets';
const PAGES = PREFIX + 'pages';
const RUNTIME = PREFIX + 'runtime';
const KEEP = [PRECACHE, ASSETS, PAGES, RUNTIME];

function strategyFor(request, origin) {
  if (request.method !== 'GET') return 'none';
  let url;
  try { url = new URL(request.url); } catch (e) { return 'none'; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'none';
  if (url.origin !== origin) return 'none';
  if (request.headers && request.headers.has('range')) return 'none';
  if (CONFIG.neverCache.indexOf(url.pathname) !== -1) return 'none';
  if (request.mode === 'navigate') return 'navigate';
  if (url.pathname.indexOf('/_app/') === 0) return 'immutable';
  if (url.search) return 'none';
  return 'swr';
}

function isCacheableResponse(response) {
  if (!response || !response.ok || response.status !== 200 || response.type !== 'basic') return false;
  const cc = response.headers.get('cache-control') || '';
  return !/no-store/i.test(cc);
}

async function cleanResponse(response) {
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
}

async function put(cacheName, request, response, limit) {
  if (!isCacheableResponse(response)) return;
  const cache = await caches.open(cacheName);
  await cache.put(request, await cleanResponse(response));
  if (limit) await trim(cacheName, limit);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE);
    await Promise.all(CONFIG.precache.map(async path => {
      const response = await fetch(new Request(path, { cache: 'reload' }));
      if (!response.ok) throw new Error('Precache failed: ' + path);
      await cache.put(path, await cleanResponse(response));
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const assets = await caches.open(ASSETS);
    for (const name of names) {
      if (name.indexOf(PREFIX) !== 0 || KEEP.indexOf(name) !== -1) continue;
      // Keep old hashed assets so pages cached by the previous version still render offline.
      if (name.indexOf(PREFIX + 'precache-') === 0) {
        const old = await caches.open(name);
        for (const request of await old.keys()) {
          if (new URL(request.url).pathname.indexOf('/_app/') !== 0) continue;
          const response = await old.match(request);
          if (response) await assets.put(request, response);
        }
      }
      await caches.delete(name);
    }
    await trim(ASSETS, CONFIG.limits.assets);
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (e) { /* unsupported */ } }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function fromCache(request) {
  const hit = await caches.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const url = new URL(request.url);
  if (!url.pathname.endsWith('/') && url.pathname.lastIndexOf('.') < url.pathname.lastIndexOf('/')) {
    return caches.match(url.pathname + '/', { ignoreSearch: true });
  }
  return undefined;
}

async function navigate(event) {
  const request = event.request;
  const network = (async () => {
    const preloaded = await event.preloadResponse;
    const response = preloaded || await fetch(request);
    const type = response.headers.get('content-type') || '';
    if (type.indexOf('text/html') !== -1) event.waitUntil(put(PAGES, request, response.clone(), CONFIG.limits.pages));
    return response;
  })();
  const cached = await fromCache(request);
  try {
    if (!cached) return await network;
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), CONFIG.navigationTimeout));
    return await Promise.race([network, timeout]);
  } catch (e) {
    network.catch(() => {});
    return cached || (await caches.match(CONFIG.offline)) || Response.error();
  }
}

async function immutable(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  put(ASSETS, request, response.clone(), CONFIG.limits.assets).catch(() => {});
  return response;
}

async function staleWhileRevalidate(event) {
  const request = event.request;
  const hit = await caches.match(request);
  const network = fetch(request).then(response => {
    put(RUNTIME, request, response.clone(), CONFIG.limits.runtime).catch(() => {});
    return response;
  });
  if (hit) { event.waitUntil(network.catch(() => {})); return hit; }
  return network;
}

self.addEventListener('fetch', event => {
  const strategy = strategyFor(event.request, self.location.origin);
  if (strategy === 'navigate') event.respondWith(navigate(event));
  else if (strategy === 'immutable') event.respondWith(immutable(event.request));
  else if (strategy === 'swr') event.respondWith(staleWhileRevalidate(event));
  // 'none': not intercepted; the browser handles it normally.
});
`;

export function serviceWorkerSource(config: { version: string; precache: string[] }): string {
  const full = {
    version: config.version,
    precache: config.precache,
    offline: OFFLINE_PATH,
    neverCache: NEVER_CACHE,
    navigationTimeout: 5000,
    limits: { pages: PAGE_CACHE_LIMIT, assets: ASSET_CACHE_LIMIT, runtime: RUNTIME_CACHE_LIMIT }
  };
  return `/* Subtitle Studio service worker ${config.version}. Generated by src/build/plugins/pwa.ts */\n'use strict';\nconst CONFIG = ${JSON.stringify(full)};\n${SW_TEMPLATE.trim()}\n`;
}

function offlinePage(ctx: PluginContext): string {
  const body = html`<section class="section container--narrow stack">
  <p class="eyebrow">${icon('wifi-off', { size: 16, className: 'eyebrow__icon' })}<span>Offline</span></p>
  <h1>You are offline</h1>
  <p class="lead">This page is not saved on this device yet.</p>
  <p data-i18n="offline.notice">${enT('offline.notice')}</p>
  <p><a class="btn btn--primary" href=".">Try again</a></p>
  <h2>Tools and pages</h2>
  <p>These open offline if you visited them before on this device:</p>
  ${linkList(ctx.pages, HELP_LINKS)}
</section>`;
  return renderUtilityPage(ctx, {
    id: 'offline', path: OFFLINE_PATH, title: 'Offline · Subtitle Studio',
    description: 'You are offline. Pages and tools you opened before keep working.', body
  });
}

export default async function pwa(ctx: PluginContext): Promise<void> {
  writeOut(join(ctx.outDir, 'manifest.webmanifest'), JSON.stringify(buildManifest(ctx), null, 2) + '\n');
  writeOut(join(ctx.outDir, 'offline', 'index.html'), offlinePage(ctx));
  const precache = precacheList(ctx.outDir);
  const version = cacheVersion(ctx.outDir, precache, SW_TEMPLATE);
  writeOut(join(ctx.outDir, 'sw.js'), serviceWorkerSource({ version, precache }));
}
