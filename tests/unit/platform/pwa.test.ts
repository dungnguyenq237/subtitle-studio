import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pwa, { NEVER_CACHE, SW_TEMPLATE, buildManifest, precacheList } from '../../../src/build/plugins/pwa';
import notFound, { type PluginContext } from '../../../src/build/plugins/not-found';
import { SITE } from '../../../src/site/config';
import type { PageDef } from '../../../src/build/types';
import { inspectPng } from '../../../scripts/generate-images.mjs';

let outDir: string;
let ctx: PluginContext;
const page = (id: string, path: string, kind: PageDef['kind']): PageDef => ({ id, path, kind, locales: ['en'], render: () => ({ title: id, description: id, body: '' }) });

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'ss-pwa-'));
  const write = (p: string, s: string) => { mkdirSync(join(outDir, p, '..'), { recursive: true }); writeFileSync(join(outDir, p), s); };
  write('index.html', '<!doctype html><title>home</title>');
  write('_app/app-ABC123.js', 'console.log(1)');
  write('_app/main-DEF456.css', 'body{}');
  write('_app/chunks/x-1.js', '1');
  write('_app/fonts/inter-latin-wght-normal-AAA.woff2', 'f');
  write('_app/fonts/inter-latin-ext-wght-normal-BBB.woff2', 'f');
  write('_app/fonts/inter-cyrillic-wght-normal-CCC.woff2', 'f');
  write('_app/app-ABC123.js.LEGAL.txt', 'legal');
  write('favicon.svg', '<svg/>');
  write('icons/icon-192.png', 'png');
  write('ads.txt', 'google.com, pub-0, DIRECT');
  ctx = {
    outDir, root: process.cwd(), site: SITE,
    assets: { css: ['/_app/main-DEF456.css'], entries: { app: { js: '/_app/app-ABC123.js', css: [] } }, preload: [], workers: {} },
    pages: [page('home', '/', 'home'), page('tools', '/tools/', 'hub'), page('tool:subtitle-editor', '/subtitle-editor/', 'editor')]
  };
  await notFound(ctx);
  await pwa(ctx);
});
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

describe('PWA plugin output', () => {
  it('writes a valid manifest', () => {
    const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8'));
    expect(manifest).toMatchObject({
      name: 'Subtitle Studio', short_name: 'Subtitles', start_url: '/', scope: '/', display: 'standalone',
      theme_color: SITE.themeColor.light, background_color: SITE.themeColor.light, categories: ['productivity', 'utilities']
    });
    expect(manifest.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`)).toEqual(['192x192:any', '512x512:any', '512x512:maskable']);
    expect(manifest.shortcuts.map((s: { url: string }) => s.url)).toEqual(['/subtitle-editor/']);
    expect(buildManifest(ctx).description).toBeTruthy();
  });

  it('writes noindex 404 and offline pages without canonical', () => {
    for (const file of ['404.html', 'offline/index.html']) {
      const doc = readFileSync(join(outDir, file), 'utf8');
      expect(doc).toContain('noindex');
      expect(doc).not.toContain('rel="canonical"');
      expect(doc).toContain('/_app/main-DEF456.css');
      expect(doc).toContain('href="/tools/"');
      expect(doc).not.toContain('href="/subtitle-sync/"'); // links only to pages that exist
      expect(doc).not.toContain('data-ad-slot');
    }
  });

  it('precaches the shell, hashed JS/CSS and Latin fonts only', () => {
    const list = precacheList(outDir);
    expect(list).toEqual(expect.arrayContaining(['/', '/offline/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png',
      '/_app/app-ABC123.js', '/_app/main-DEF456.css', '/_app/chunks/x-1.js', '/_app/fonts/inter-latin-wght-normal-AAA.woff2']));
    for (const excluded of ['/ads.txt', '/_app/app-ABC123.js.LEGAL.txt', '/_app/fonts/inter-latin-ext-wght-normal-BBB.woff2', '/_app/fonts/inter-cyrillic-wght-normal-CCC.woff2', '/icons/icon-512.png']) {
      expect(list).not.toContain(excluded);
    }
    const sw = readFileSync(join(outDir, 'sw.js'), 'utf8');
    expect(sw).toMatch(/subtitle-studio-/);
    // skipWaiting only in response to the page's SKIP_WAITING message (update flow), never on install.
    expect(sw.match(/skipWaiting\(\)/g)).toHaveLength(1);
    expect(sw).toMatch(/type === 'SKIP_WAITING'\) self\.skipWaiting\(\)/);
  });
});

describe('service worker routing', () => {
  const origin = 'https://subtitle-studio-wwny.onrender.com';
  const sw = () => {
    const self = { addEventListener: () => {}, location: { origin }, registration: {}, clients: {} };
    const CONFIG = { version: 'test', precache: [], offline: '/offline/', neverCache: NEVER_CACHE, navigationTimeout: 5000, limits: { pages: 60, assets: 200, runtime: 80 } };
    return new Function('self', 'CONFIG', 'caches', `${SW_TEMPLATE}\nreturn { strategyFor, isCacheableResponse };`)(self, CONFIG, {}) as {
      strategyFor(request: unknown, origin: string): string; isCacheableResponse(response: unknown): boolean;
    };
  };
  const req = (url: string, init: { method?: string; mode?: string; headers?: Record<string, string> } = {}) =>
    ({ url, method: init.method ?? 'GET', mode: init.mode ?? 'no-cors', headers: new Headers(init.headers ?? {}) });

  it('routes requests to the right strategy', () => {
    const { strategyFor } = sw();
    expect(strategyFor(req(origin + '/srt-to-vtt/', { mode: 'navigate' }), origin)).toBe('navigate');
    expect(strategyFor(req(origin + '/_app/app-ABC.js'), origin)).toBe('immutable');
    expect(strategyFor(req(origin + '/i18n/fr.json'), origin)).toBe('swr');
    expect(strategyFor(req(origin + '/icons/icon-192.png'), origin)).toBe('swr');
  });

  it('never handles ads, crawler files, cross-origin, non-GET, Range or non-http requests', () => {
    const { strategyFor } = sw();
    for (const path of ['/ads.txt', '/robots.txt', '/sitemap.xml', '/sw.js']) expect(strategyFor(req(origin + path), origin), path).toBe('none');
    expect(strategyFor(req('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'), origin)).toBe('none');
    expect(strategyFor(req('https://www.googletagmanager.com/gtag/js', { mode: 'navigate' }), origin)).toBe('none');
    expect(strategyFor(req(origin + '/api/e', { method: 'POST' }), origin)).toBe('none');
    expect(strategyFor(req(origin + '/media.mp4', { headers: { range: 'bytes=0-' } }), origin)).toBe('none');
    expect(strategyFor(req('blob:' + origin + '/1234'), origin)).toBe('none');
    expect(strategyFor(req('data:text/plain,hi'), origin)).toBe('none');
    expect(strategyFor(req(origin + '/i18n/fr.json?x=1'), origin)).toBe('none');
  });

  it('only caches successful same-origin responses without no-store', () => {
    const { isCacheableResponse } = sw();
    const res = (status: number, type: string, cc = '') => ({ ok: status >= 200 && status < 300, status, type, headers: new Headers(cc ? { 'cache-control': cc } : {}) });
    expect(isCacheableResponse(res(200, 'basic'))).toBe(true);
    expect(isCacheableResponse(res(404, 'basic'))).toBe(false);
    expect(isCacheableResponse(res(206, 'basic'))).toBe(false);
    expect(isCacheableResponse(res(0, 'opaque'))).toBe(false);
    expect(isCacheableResponse(res(200, 'cors'))).toBe(false);
    expect(isCacheableResponse(res(200, 'basic', 'no-store'))).toBe(false);
  });
});

describe('generated images', () => {
  const files: [string, number, number][] = [
    ['public/icons/icon-192.png', 192, 192], ['public/icons/icon-512.png', 512, 512], ['public/icons/icon-maskable-512.png', 512, 512],
    ['public/icons/apple-touch-icon.png', 180, 180], ['public/icons/favicon-32.png', 32, 32], ['public/og/default.png', 1200, 630]
  ];
  for (const [file, w, h] of files) {
    it(`${file} is a valid ${w}×${h} PNG`, () => {
      expect(existsSync(file)).toBe(true);
      expect(inspectPng(readFileSync(file))).toEqual({ width: w, height: h });
    });
  }
});
