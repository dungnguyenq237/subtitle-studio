/**
 * Trust and project pages: about, contact, privacy, terms, accessibility, advertising, changelog.
 * Content: src/content/pages/<id>.md with single-line frontmatter:
 *   title, description, h1, lead, updated (YYYY-MM-DD), kind (info|legal), schema (optional schema.org page type)
 * Body directives (own line): ::all-tools → grouped list of every tool from the route registry.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { html, raw } from '../build/html';
import { icon } from '../build/icons';
import { breadcrumbs } from '../build/components';
import { CONTENT_DIR, parseFrontmatter } from '../build/content';
import type { Crumb, PageContext, PageDef, PageKind } from '../build/types';
import { TOOLS, TOOL_CATEGORIES } from '../site/routes';
import { checkMeta, renderProse, tocNav } from './formats';

const IDS = ['about', 'contact', 'privacy', 'terms', 'accessibility', 'advertising', 'changelog'] as const;

const CATEGORY_NAMES: Record<string, string> = {
  convert: 'Convert', edit: 'Edit', sync: 'Timing and sync', repair: 'Repair', create: 'Languages', analyze: 'Check quality'
};

function allTools(ctx: PageContext): string {
  return TOOL_CATEGORIES.map(cat => {
    const tools = TOOLS.filter(t => t.category === cat);
    if (!tools.length) return '';
    return `- **${CATEGORY_NAMES[cat] ?? cat}:** ${tools.map(t => `[${ctx.t(`tool.${t.slug}.name`)}](tool:${t.slug})`).join(', ')}`;
  }).filter(Boolean).join('\n');
}

function expand(ctx: PageContext, body: string): string {
  return body.split(/\r?\n/).map(line => /^::all-tools\s*$/.test(line) ? allTools(ctx) : line)
    .join('\n')
    .replace(/\{\{repo\}\}/g, ctx.site.repo)
    .replace(/\{\{issues\}\}/g, ctx.site.issues)
    .replace(/\{\{maintainer\}\}/g, ctx.site.maintainerProfile);
}

function define(id: typeof IDS[number]): PageDef {
  const rel = join('src', 'content', 'pages', `${id}.md`);
  const full = join(CONTENT_DIR, 'pages', `${id}.md`);
  if (!existsSync(full)) throw new Error(`Missing trust page content: ${rel}`);
  const { data, body } = parseFrontmatter(readFileSync(full, 'utf8'));
  const kind: PageKind = data.kind === 'legal' ? 'legal' : 'info';
  return {
    id,
    path: `/${id}/`,
    kind,
    locales: ['en'],
    sources: [rel],
    lastmod: data.updated || undefined,
    render(ctx) {
      const title = data.title ?? id;
      const description = data.description ?? '';
      checkMeta(id, title, description);
      const crumbs: Crumb[] = [{ name: ctx.t('breadcrumb.home'), href: ctx.link('home') }];
      if (id !== 'about') crumbs.push({ name: ctx.t('footer.about'), href: ctx.link('about') });
      crumbs.push({ name: data.h1 ?? title, href: ctx.path });
      const { html: bodyHtml, toc } = renderProse(ctx, expand(ctx, body));
      const hasAside = toc.length > 3;
      const article = html`<article>
    <header><p class="eyebrow">${kind === 'legal' ? 'Policy' : 'Project'}</p><h1>${data.h1 ?? title}</h1>
      ${data.lead ? html`<p class="lead">${data.lead}</p>` : ''}
      ${data.updated ? html`<div class="article__meta"><span>${icon('clock', { size: 16 })} ${id === 'privacy' || id === 'terms' ? 'Effective' : 'Updated'} <time datetime="${data.updated}">${data.updated}</time></span></div>` : ''}
    </header>
    <div class="prose">${raw(bodyHtml)}</div>
  </article>`;
      return {
        title,
        description,
        breadcrumbs: crumbs,
        adEligible: false,
        updated: data.updated || undefined,
        body: html`${breadcrumbs(ctx, crumbs)}
${hasAside ? html`<div class="article">${article}<aside class="article__aside">${tocNav(toc)}</aside></div>` : article}`,
        jsonLd: data.schema ? [{ '@type': [data.schema], '@id': ctx.absolute(ctx.path) + '#webpage', name: title, url: ctx.absolute(ctx.path), ...(data.updated ? { dateModified: data.updated } : {}) }] : []
      };
    }
  };
}

export const pages: PageDef[] = IDS.map(define);
