/**
 * Writes dist/404.html: branded, noindex, uses the shared layout (global CSS, header, footer, app entry).
 * Render static sites serve /404.html with a 404 status for unmatched paths (see final report/DEPLOYMENT.md).
 * Also exports renderUtilityPage() reused by the PWA plugin for the offline page.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { html, type Raw } from '../html';
import { icon } from '../icons';
import { renderDocument, type AssetInfo } from '../layout';
import { createTranslator, loadMessages } from '../i18n';
import { localizePath } from '../../i18n/locales';
import type { SiteConfig } from '../../site/config';
import type { PageContext, PageDef, PageKind } from '../types';

export interface PluginContext { outDir: string; assets: AssetInfo; pages: PageDef[]; site: SiteConfig; root: string }

/** English build-time translator for utility pages. */
export const enT = (key: string): string => createTranslator('en')(key);

export interface UtilityLink { id: string; label: string; icon: string }

/** English path of an existing page, or undefined. */
export function pathOf(pages: PageDef[], id: string): string | undefined {
  const page = pages.find(p => p.id === id);
  return page && page.locales.includes('en') ? localizePath(page.path, 'en') : undefined;
}

/** Links to existing pages only (utility pages are rendered outside the page registry). */
export function linkList(pages: PageDef[], links: UtilityLink[]): Raw {
  const items = links.map(l => ({ ...l, href: pathOf(pages, l.id) })).filter(l => l.href);
  return html`<ul class="link-list">${items.map(l => html`<li><a href="${l.href as string}">${icon(l.icon, { size: 18 })}<span>${l.label}</span></a></li>`)}</ul>`;
}

/**
 * Render a non-indexed English utility page (404, offline) through the shared document shell.
 * Canonical and og:url are removed: these documents are served at arbitrary URLs.
 */
export function renderUtilityPage(ctx: PluginContext, options: { id: string; path: string; kind?: PageKind; title: string; description: string; body: Raw }): string {
  const t = createTranslator('en');
  const def: PageDef = {
    id: options.id, path: options.path, kind: options.kind ?? 'info', locales: ['en'], sitemap: false,
    render: () => ({ title: options.title, description: options.description, body: options.body, robots: 'noindex, follow', adEligible: false })
  };
  const pageCtx: PageContext = {
    locale: 'en', t, site: ctx.site, pageId: def.id, path: def.path,
    absolute: p => ctx.site.url + p,
    hasPage: (id, l = 'en') => ctx.pages.find(p => p.id === id)?.locales.includes(l) ?? false,
    link: id => pathOf(ctx.pages, id) ?? '/'
  };
  const page = def.render(pageCtx);
  const messages = { ...loadMessages('en', ['common', 'core']) };
  return renderDocument({ def, page, ctx: pageCtx, assets: ctx.assets, alternates: {}, messages })
    .replace(/<link rel="canonical"[^>]*>\n?/, '')
    .replace(/<meta property="og:url"[^>]*>\n?/, '');
}

export function writeOut(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

export const HELP_LINKS: UtilityLink[] = [
  { id: 'home', label: 'Home', icon: 'house' },
  { id: 'tools', label: 'All subtitle tools', icon: 'layout-grid' },
  { id: 'tool:subtitle-editor', label: 'Subtitle Editor', icon: 'square-pen' },
  { id: 'tool:subtitle-converter', label: 'Subtitle Converter', icon: 'refresh-cw' },
  { id: 'tool:subtitle-sync', label: 'Subtitle Sync', icon: 'timer' },
  { id: 'guides', label: 'Subtitle guides', icon: 'book-open' }
];

export default async function notFound(ctx: PluginContext): Promise<void> {
  const body = html`<section class="section container--narrow stack">
  <p class="eyebrow">${icon('circle-help', { size: 16, className: 'eyebrow__icon' })}<span>Error 404</span></p>
  <h1>Page not found</h1>
  <p class="lead">This address does not match a page on Subtitle Studio. It may have moved, or the link may contain a typo.</p>
  <p>Your files are never uploaded, so nothing was lost. Pick a tool or guide below to continue.</p>
  ${linkList(ctx.pages, HELP_LINKS)}
</section>`;
  const doc = renderUtilityPage(ctx, {
    id: 'not-found', path: '/404.html', title: 'Page not found · Subtitle Studio',
    description: 'The page you requested does not exist on Subtitle Studio.', body
  });
  writeOut(join(ctx.outDir, '404.html'), doc);
}
