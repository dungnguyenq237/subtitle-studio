/**
 * Guides: /guides/ hub and /guides/<slug>/ articles rendered from src/content/guides/<slug>.md.
 *
 * Frontmatter (all single-line):
 *   title, description, summary, published (YYYY-MM-DD), updated (YYYY-MM-DD),
 *   category (timing|conversion|editing|repair|languages|accessibility|platforms|formats),
 *   tools (comma-separated tool slugs), related (comma-separated guide slugs)
 * Body directives (on their own line):
 *   ::tool[slug]          → call-to-action card linking a tool
 *   ::sample[file.srt]    → download link for public/examples/files/file.srt
 */
import { marked } from 'marked';
import { html, raw, type Raw } from '../build/html';
import { icon } from '../build/icons';
import { breadcrumbs, toolCard } from '../build/components';
import { list, listMarkdown } from '../build/content';
import type { PageContext, PageDef } from '../build/types';
import { GUIDES, toolBySlug } from '../site/routes';

const CATEGORY_LABELS: Record<string, string> = {
  timing: 'Timing and synchronization',
  conversion: 'Converting formats',
  editing: 'Editing and structure',
  repair: 'Repairing files',
  languages: 'Languages and translation',
  accessibility: 'Accessibility and readability',
  platforms: 'Platforms and players',
  formats: 'Formats explained'
};

interface Guide { slug: string; title: string; description: string; summary: string; published: string; updated: string; category: string; tools: string[]; related: string[]; body: string; file: string }

function loadGuides(): Guide[] {
  const order = new Map(GUIDES.map((g, i) => [g.slug, i]));
  return listMarkdown('guides').map(g => ({
    slug: g.slug,
    title: g.data.title ?? g.slug,
    description: g.data.description ?? '',
    summary: g.data.summary ?? g.data.description ?? '',
    published: g.data.published ?? '',
    updated: g.data.updated ?? g.data.published ?? '',
    category: g.data.category ?? 'editing',
    tools: list(g.data.tools),
    related: list(g.data.related),
    body: g.body,
    file: g.file
  })).sort((a, b) => (order.get(a.slug) ?? 999) - (order.get(b.slug) ?? 999));
}

const slugify = (text: string) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

function renderBody(ctx: PageContext, markdown: string): { html: string; toc: { id: string; text: string }[] } {
  const toc: { id: string; text: string }[] = [];
  const lines = markdown.split(/\r?\n/).map(line => {
    const tool = /^::tool\[([a-z0-9-]+)\]\s*$/.exec(line);
    if (tool) {
      toolBySlug(tool[1]);
      return `\n<div class="callout-tool"><p>${ctx.t(`tool.${tool[1]}.summary`)}</p><a class="btn btn--primary" href="${ctx.link('tool:' + tool[1])}">${ctx.t(`tool.${tool[1]}.name`)}</a></div>\n`;
    }
    const sample = /^::sample\[([\w.-]+)\]\s*$/.exec(line);
    if (sample) return `\n<p><a class="btn" href="/examples/files/${sample[1]}" download>${icon('download', { size: 16 }).value}<span>Download ${sample[1]}</span></a></p>\n`;
    return line;
  });
  const renderer = new marked.Renderer();
  renderer.heading = ({ tokens, depth }) => {
    const text = marked.Parser.parseInline(tokens);
    const id = slugify(text);
    if (depth === 2) toc.push({ id, text: text.replace(/<[^>]+>/g, '') });
    return `<h${depth} id="${id}">${text}</h${depth}>\n`;
  };
  renderer.link = ({ href, title, tokens }) => {
    const text = marked.Parser.parseInline(tokens);
    const external = /^https?:\/\//.test(href) && !href.startsWith(ctx.site.url);
    return `<a href="${href}"${title ? ` title="${title}"` : ''}${external ? ' rel="noopener"' : ''}>${text}</a>`;
  };
  renderer.table = token => {
    const head = token.header.map(c => `<th scope="col">${marked.Parser.parseInline(c.tokens)}</th>`).join('');
    const rows = token.rows.map(r => `<tr>${r.map(c => `<td>${marked.Parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('');
    return `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>\n`;
  };
  const out = marked.parse(lines.join('\n'), { async: false, renderer }) as string;
  return { html: out, toc };
}

const readingMinutes = (md: string) => Math.max(2, Math.round(md.split(/\s+/).length / 220));

export function pages(): PageDef[] {
  const guides = loadGuides();
  const bySlug = new Map(guides.map(g => [g.slug, g]));

  const hub: PageDef = {
    id: 'guides',
    path: '/guides/',
    kind: 'hub',
    locales: ['en'],
    sources: guides.map(g => g.file),
    render(ctx) {
      const crumbs = [{ name: ctx.t('breadcrumb.home'), href: ctx.link('home') }, { name: ctx.t('breadcrumb.guides'), href: ctx.path }];
      const groups = Object.keys(CATEGORY_LABELS).map(cat => ({ cat, items: guides.filter(g => g.category === cat) })).filter(g => g.items.length);
      return {
        title: 'Subtitle Guides: Sync, Convert, Repair and Translate | Subtitle Studio',
        description: 'Practical, step-by-step subtitle guides with sample files: fix timing, convert SRT and WebVTT, repair broken files, create bilingual and accessible captions.',
        breadcrumbs: crumbs,
        adEligible: true,
        body: html`${breadcrumbs(ctx, crumbs)}
<header class="tool-hero"><div class="tool-hero__text"><h1>Subtitle guides</h1>
<p class="lead">Each guide answers one concrete subtitle problem with a worked example, the expected result and the cases where the obvious fix does not work. Sample files are original and free to reuse.</p></div></header>
${groups.map(group => html`<section class="section" aria-labelledby="g-${group.cat}">
  <h2 id="g-${group.cat}">${CATEGORY_LABELS[group.cat]}</h2>
  <div class="card-grid">${group.items.map(g => html`<a class="tool-card" href="${ctx.link('guide:' + g.slug)}"><span class="tool-card__icon">${icon('book-open')}</span><span class="tool-card__body"><span class="tool-card__name">${g.title}</span><span class="tool-card__summary">${g.summary}</span></span></a>`)}</div>
</section>`)}`,
        jsonLd: [{ '@type': 'CollectionPage', name: 'Subtitle guides', url: ctx.absolute(ctx.path), hasPart: guides.map(g => ({ '@type': 'Article', headline: g.title, url: ctx.absolute(`/guides/${g.slug}/`) })) }]
      };
    }
  };

  const articles: PageDef[] = guides.map(g => ({
    id: `guide:${g.slug}`,
    path: `/guides/${g.slug}/`,
    kind: 'guide',
    locales: ['en'],
    lastmod: g.updated || undefined,
    sources: [g.file],
    render(ctx): ReturnType<PageDef['render']> {
      const crumbs = [
        { name: ctx.t('breadcrumb.home'), href: ctx.link('home') },
        { name: ctx.t('breadcrumb.guides'), href: ctx.link('guides') },
        { name: g.title, href: ctx.path }
      ];
      const { html: bodyHtml, toc } = renderBody(ctx, g.body);
      const related = g.related.map(s => bySlug.get(s)).filter((x): x is Guide => Boolean(x));
      const aside: Raw = html`<aside class="article__aside">
  ${toc.length > 2 ? html`<nav class="toc" aria-labelledby="toc-title"><h2 id="toc-title">On this page</h2><ol>${toc.map(item => html`<li><a href="#${item.id}">${item.text}</a></li>`)}</ol></nav>` : ''}
  ${g.tools.length ? html`<div><h2>Tools for this task</h2><div class="stack">${g.tools.map(slug => toolCard(ctx, slug, { compact: true }))}</div></div>` : ''}
</aside>`;
      return {
        title: (g.title + ' | Subtitle Studio').length <= 65 ? `${g.title} | Subtitle Studio` : g.title,
        description: g.description,
        ogType: 'article',
        breadcrumbs: crumbs,
        adEligible: true,
        published: g.published,
        updated: g.updated,
        body: html`${breadcrumbs(ctx, crumbs)}
<div class="article">
  <article>
    <header><p class="eyebrow">${CATEGORY_LABELS[g.category] ?? 'Guide'}</p><h1>${g.title}</h1>
      <p class="lead">${g.description}</p>
      <div class="article__meta">${g.updated ? html`<span>${icon('clock', { size: 16 })} Updated <time datetime="${g.updated}">${g.updated}</time></span>` : ''}<span>${readingMinutes(g.body)} min read</span><span>By the Subtitle Studio project</span></div>
    </header>
    <div class="prose">${raw(bodyHtml)}</div>
    ${related.length ? html`<section class="section" aria-labelledby="related-guides"><h2 id="related-guides">Related guides</h2><ul class="link-list">${related.map(r => html`<li><a href="${ctx.link('guide:' + r.slug)}">${icon('book-open', { size: 16 })}<span>${r.title}</span></a></li>`)}</ul></section>` : ''}
  </article>
  ${aside}
</div>`,
        jsonLd: [{
          '@type': 'Article',
          headline: g.title,
          description: g.description,
          datePublished: g.published || undefined,
          dateModified: g.updated || undefined,
          inLanguage: 'en',
          mainEntityOfPage: ctx.absolute(ctx.path),
          author: { '@type': 'Organization', name: 'Subtitle Studio', url: ctx.absolute('/about/') },
          publisher: { '@type': 'Organization', name: 'Subtitle Studio', url: ctx.absolute('/') }
        }]
      };
    }
  }));

  return [hub, ...articles];
}
