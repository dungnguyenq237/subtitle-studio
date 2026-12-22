/**
 * Format references: /formats/ hub and /formats/<id>/ pages from src/content/formats/<id>.md.
 *
 * Frontmatter (single-line): title, description, h1, lead, name, extension, mime, timing, styling,
 * spec (inline markdown), updated (YYYY-MM-DD), tools (comma-separated tool slugs),
 * guides (comma-separated guide slugs).
 *
 * Also exports the shared prose renderer used by src/pages/reference.ts and src/pages/trust.ts.
 * Markdown links may use page ids: [SRT to VTT](tool:srt-to-vtt), (guide:slug), (format:srt), (page:privacy).
 * Block directives on their own line: ::tool[slug], ::tools[a,b,c], ::sample[file.srt].
 */
import { marked } from 'marked';
import { html, raw, escapeHtml, type Raw } from '../build/html';
import { icon } from '../build/icons';
import { breadcrumbs, inline, toolCard } from '../build/components';
import { list, listMarkdown } from '../build/content';
import type { Crumb, PageContext, PageDef } from '../build/types';
import { FORMATS, GUIDES, toolBySlug } from '../site/routes';

/* ---------------- shared helpers ---------------- */

export interface TocItem { id: string; text: string }

const stripTags = (s: string) => s.replace(/<[^>]+>/g, '');
export const slugify = (text: string) => stripTags(text).toLowerCase().replace(/&[a-z]+;|&#\d+;/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

const GUIDE_SLUGS = new Set(GUIDES.map(g => g.slug));

/** Resolve `tool:`, `guide:`, `format:` and `page:` hrefs through ctx.link (so missing pages are reported). */
export function resolveHref(ctx: PageContext, href: string): string {
  const m = /^(tool|guide|format|page):([a-z0-9-]+)(#[\w-]+)?$/.exec(href);
  if (!m) return href;
  const [, kind, id, hash = ''] = m;
  if (kind === 'tool') toolBySlug(id);
  if (kind === 'guide' && !GUIDE_SLUGS.has(id)) throw new Error(`Unknown guide slug in content: ${id}`);
  if (kind === 'format' && !(FORMATS as readonly string[]).includes(id)) throw new Error(`Unknown format in content: ${id}`);
  return ctx.link(kind === 'page' ? id : `${kind}:${id}`) + hash;
}

/** Render trusted authored markdown with heading anchors, accessible tables and page-id links. */
export function renderProse(ctx: PageContext, markdown: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const lines = markdown.split(/\r?\n/).map(line => {
    const tool = /^::tool\[([a-z0-9-]+)\]\s*$/.exec(line);
    if (tool) {
      toolBySlug(tool[1]);
      return `\n<div class="callout-tool"><p>${escapeHtml(ctx.t(`tool.${tool[1]}.summary`))}</p><a class="btn btn--primary" href="${ctx.link('tool:' + tool[1])}">${escapeHtml(ctx.t(`tool.${tool[1]}.name`))}</a></div>\n`;
    }
    const tools = /^::tools\[([a-z0-9-,\s]+)\]\s*$/.exec(line);
    if (tools) return `\n<div class="card-grid">${list(tools[1]).map(slug => toolCard(ctx, slug).value).join('')}</div>\n`;
    const sample = /^::sample\[([\w.-]+)\]\s*$/.exec(line);
    if (sample) return `\n<p><a class="btn" href="/examples/files/${sample[1]}" download>${icon('download', { size: 16 }).value}<span>Download ${escapeHtml(sample[1])}</span></a></p>\n`;
    return line;
  });
  const renderer = new marked.Renderer();
  const used = new Set<string>();
  renderer.heading = ({ tokens, depth }) => {
    const text = marked.Parser.parseInline(tokens);
    let id = slugify(text) || 'section';
    for (let n = 2; used.has(id); n++) id = `${slugify(text)}-${n}`;
    used.add(id);
    if (depth === 2) toc.push({ id, text: stripTags(text) });
    return `<h${depth} id="${id}">${text}</h${depth}>\n`;
  };
  renderer.link = ({ href, title, tokens }) => {
    const text = marked.Parser.parseInline(tokens);
    const target = resolveHref(ctx, href);
    const external = /^https?:\/\//.test(target) && !target.startsWith(ctx.site.url);
    return `<a href="${escapeHtml(target)}"${title ? ` title="${escapeHtml(title)}"` : ''}${external ? ' rel="noopener"' : ''}>${text}</a>`;
  };
  renderer.code = ({ text, lang }) =>
    `<pre tabindex="0"${lang ? ` aria-label="${escapeHtml(lang)} example"` : ''}><code>${escapeHtml(text)}</code></pre>\n`;
  renderer.table = token => {
    const head = token.header.map(c => `<th scope="col">${marked.Parser.parseInline(c.tokens)}</th>`).join('');
    const rows = token.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${marked.Parser.parseInline(c.tokens)}</th>` : `<td>${marked.Parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('');
    return `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>\n`;
  };
  const out = marked.parse(lines.join('\n'), { async: false, renderer }) as string;
  return { html: out, toc };
}

/** Inline markdown that understands page-id links. */
export function inlineLinks(ctx: PageContext, md: string): Raw {
  return inline(md.replace(/\]\(((?:tool|guide|format|page):[a-z0-9-]+(?:#[\w-]+)?)\)/g, (_, href: string) => `](${resolveHref(ctx, href)})`));
}

/** Build-time sanity check for metadata lengths (does not fail the build). */
export function checkMeta(id: string, title: string, description: string): void {
  if (title.length > 60) console.warn(`[reference] ${id}: title is ${title.length} chars (max 60): ${title}`);
  if (description.length < 140 || description.length > 160) console.warn(`[reference] ${id}: description is ${description.length} chars (want 140–160)`);
}

export function tocNav(toc: TocItem[]): Raw {
  return toc.length > 2
    ? html`<nav class="toc" aria-labelledby="toc-title"><h2 id="toc-title">On this page</h2><ol>${toc.map(item => html`<li><a href="#${item.id}">${item.text}</a></li>`)}</ol></nav>`
    : raw('');
}

export const ORG = (ctx: PageContext) => ({
  author: { '@type': 'Organization', name: 'Subtitle Studio', url: ctx.absolute('/about/') },
  publisher: { '@type': 'Organization', name: 'Subtitle Studio', url: ctx.absolute('/') }
});

const GUIDE_TITLES: Record<string, string> = Object.fromEntries(listMarkdown('guides').map(g => [g.slug, g.data.title ?? g.slug]));
export const guideTitle = (slug: string) => GUIDE_TITLES[slug] ?? slug.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

/* ---------------- formats ---------------- */

interface FormatDoc {
  id: string; title: string; description: string; h1: string; lead: string; name: string;
  extension: string; mime: string; timing: string; styling: string; spec: string; updated: string;
  tools: string[]; guides: string[]; body: string; file: string;
}

function loadFormats(): FormatDoc[] {
  const docs = listMarkdown('formats').map(d => ({
    id: d.slug,
    title: d.data.title ?? d.slug,
    description: d.data.description ?? '',
    h1: d.data.h1 ?? d.slug,
    lead: d.data.lead ?? '',
    name: d.data.name ?? d.slug.toUpperCase(),
    extension: d.data.extension ?? '',
    mime: d.data.mime ?? '',
    timing: d.data.timing ?? '',
    styling: d.data.styling ?? '',
    spec: d.data.spec ?? '',
    updated: d.data.updated ?? '',
    tools: list(d.data.tools),
    guides: list(d.data.guides),
    body: d.body,
    file: d.file
  }));
  for (const id of FORMATS) if (!docs.some(d => d.id === id)) throw new Error(`Missing format content: src/content/formats/${id}.md`);
  return FORMATS.map(id => docs.find(d => d.id === id)!);
}

/** Comparison table rows for the hub (authored here: it summarises the five reference pages). */
const COMPARISON: Record<string, { example: string; styling: string; position: string; standard: string; bestFor: string }> = {
  srt: { example: '00:01:02,500', styling: 'Basic tags (italic, bold, underline, font colour) — player-dependent', position: 'Not in the format; some players read {\\an8}', standard: 'None (de facto)', bestFor: 'Maximum compatibility: players, editors, uploads' },
  webvtt: { example: '01:02.500 or 00:01:02.500', styling: 'Tags, classes, voices, CSS via ::cue', position: 'Cue settings and regions', standard: 'W3C', bestFor: 'HTML5 video, web players, streaming' },
  ass: { example: '0:01:02.50', styling: 'Named styles, fonts, colours, borders, karaoke, effects', position: 'Alignment, margins, exact \\pos, movement', standard: 'None (de facto)', bestFor: 'Typeset fansubs, signs, karaoke, styled bilingual' },
  sbv: { example: '0:01:02.500', styling: 'None', position: 'None', standard: 'None (de facto)', bestFor: 'Simple YouTube caption files' },
  ttml: { example: '00:01:02.500, 00:01:02:12 or 62.5s', styling: 'Rich XML styling (tts:*)', position: 'Regions with origin and extent', standard: 'W3C (TTML1, TTML2)', bestFor: 'Broadcast and streaming delivery, archives' }
};

export function pages(): PageDef[] {
  const formats = loadFormats();
  const sources = formats.map(f => f.file);

  const hub: PageDef = {
    id: 'formats',
    path: '/formats/',
    kind: 'hub',
    locales: ['en'],
    sources: [...sources, 'src/pages/formats.ts'],
    render(ctx) {
      const crumbs: Crumb[] = [{ name: ctx.t('breadcrumb.home'), href: ctx.link('home') }, { name: ctx.t('breadcrumb.formats'), href: ctx.path }];
      const title = 'Subtitle Format Reference: SRT, VTT, ASS, SBV, TTML';
      const description = 'Compare SRT, WebVTT, ASS, SBV and TTML subtitle formats: timing syntax, styling, positioning, standards and the converter to use for each one.';
      checkMeta('formats', title, description);
      return {
        title, description, breadcrumbs: crumbs, adEligible: true,
        body: html`${breadcrumbs(ctx, crumbs)}
<header class="tool-hero"><div class="tool-hero__text"><p class="eyebrow">Reference</p><h1>Subtitle format reference</h1>
<p class="lead">Five text formats cover almost every subtitle file you will meet. They all store the same core idea — text plus a start and end time — but differ in how they write timestamps, what styling they keep and who defines them.</p></div></header>
<section class="section" aria-labelledby="compare">
  <h2 id="compare">Formats compared</h2>
  <div class="table-wrap"><table class="table">
    <caption class="visually-hidden">Comparison of subtitle formats</caption>
    <thead><tr><th scope="col">Format</th><th scope="col">Extension</th><th scope="col">Timestamp example</th><th scope="col">Styling</th><th scope="col">Positioning</th><th scope="col">Standard</th><th scope="col">Best for</th></tr></thead>
    <tbody>${formats.map(f => { const c = COMPARISON[f.id]; return html`<tr><th scope="row"><a href="${ctx.link('format:' + f.id)}">${f.name}</a></th><td>${f.extension}</td><td class="timecode">${c.example}</td><td>${c.styling}</td><td>${c.position}</td><td>${c.standard}</td><td>${c.bestFor}</td></tr>`; })}</tbody>
  </table></div>
</section>
<section class="section" aria-labelledby="refs">
  <h2 id="refs">Format pages</h2>
  <div class="card-grid">${formats.map(f => html`<a class="tool-card" href="${ctx.link('format:' + f.id)}"><span class="tool-card__icon">${icon('file-code')}</span><span class="tool-card__body"><span class="tool-card__name">${f.h1}</span><span class="tool-card__summary">${f.lead}</span></span></a>`)}</div>
</section>
<section class="section prose" aria-labelledby="choose">
  <h2 id="choose">Which format should you use?</h2>
  <ul>
    <li><strong>Uploading to a platform or importing into a video editor:</strong> SRT is the safest choice. Check the platform's own list of accepted formats first.</li>
    <li><strong>Playing captions in a web page with the HTML <code>&lt;track&gt;</code> element:</strong> use WebVTT. Browsers do not play SRT natively.</li>
    <li><strong>Keeping fonts, colours, signs or karaoke:</strong> keep an ASS master file and export simpler formats from it when needed.</li>
    <li><strong>Delivering to a broadcaster or streaming service:</strong> follow their delivery specification; many ask for a specific TTML profile such as IMSC or EBU-TT-D.</li>
  </ul>
  <p>Converting from a rich format to a simple one loses information: styles, positions and comments have nowhere to go. Subtitle Studio's converters list what will be dropped before you download. For a hands-on comparison, read <a href="${ctx.link('guide:srt-vs-webvtt-vs-ass')}">${guideTitle('srt-vs-webvtt-vs-ass')}</a> or download the <a href="${ctx.link('examples')}">sample files</a>.</p>
</section>
<section class="section" aria-labelledby="convert">
  <h2 id="convert">Convert between formats</h2>
  <div class="card-grid">${['subtitle-converter', 'batch-subtitle-converter', 'srt-to-vtt', 'vtt-to-srt'].map(s => toolCard(ctx, s))}</div>
</section>`,
        jsonLd: [{ '@type': 'CollectionPage', name: 'Subtitle format reference', url: ctx.absolute(ctx.path), hasPart: formats.map(f => ({ '@type': 'TechArticle', headline: f.h1, url: ctx.absolute(`/formats/${f.id}/`) })) }]
      };
    }
  };

  const refs: PageDef[] = formats.map(f => ({
    id: `format:${f.id}`,
    path: `/formats/${f.id}/`,
    kind: 'format',
    locales: ['en'],
    lastmod: f.updated || undefined,
    sources: [f.file],
    render(ctx): ReturnType<PageDef['render']> {
      const crumbs: Crumb[] = [
        { name: ctx.t('breadcrumb.home'), href: ctx.link('home') },
        { name: ctx.t('breadcrumb.formats'), href: ctx.link('formats') },
        { name: f.name, href: ctx.path }
      ];
      checkMeta(`format:${f.id}`, f.title, f.description);
      const { html: bodyHtml, toc } = renderProse(ctx, f.body);
      const others = formats.filter(o => o.id !== f.id);
      const facts: [string, string][] = [['File extension', f.extension], ['MIME type', f.mime], ['Timestamp', f.timing], ['Styling', f.styling], ['Specification', f.spec]];
      return {
        title: f.title,
        description: f.description,
        ogType: 'article',
        breadcrumbs: crumbs,
        adEligible: true,
        updated: f.updated || undefined,
        body: html`${breadcrumbs(ctx, crumbs)}
<div class="article">
  <article>
    <header><p class="eyebrow">Format reference</p><h1>${f.h1}</h1>
      <p class="lead">${f.lead}</p>
      <div class="article__meta">${f.updated ? html`<span>${icon('clock', { size: 16 })} Updated <time datetime="${f.updated}">${f.updated}</time></span>` : ''}<span>By the Subtitle Studio project</span></div>
    </header>
    <div class="prose">
      <table><caption class="visually-hidden">${f.name} at a glance</caption><tbody>${facts.filter(([, v]) => v).map(([k, v]) => html`<tr><th scope="row">${k}</th><td>${inlineLinks(ctx, v)}</td></tr>`)}</tbody></table>
      ${raw(bodyHtml)}
    </div>
    ${f.tools.length ? html`<section class="section" aria-labelledby="fmt-tools"><h2 id="fmt-tools">Convert ${f.name} files</h2><div class="card-grid">${f.tools.map(s => toolCard(ctx, s))}</div></section>` : ''}
    ${f.guides.length ? html`<section class="section" aria-labelledby="fmt-guides"><h2 id="fmt-guides">Related guides</h2><ul class="link-list">${f.guides.map(g => html`<li><a href="${resolveHref(ctx, 'guide:' + g)}">${icon('book-open', { size: 16 })}<span>${guideTitle(g)}</span></a></li>`)}</ul></section>` : ''}
    <section class="section" aria-labelledby="fmt-others"><h2 id="fmt-others">Other formats</h2><ul class="link-list">${others.map(o => html`<li><a href="${ctx.link('format:' + o.id)}">${icon('file-code', { size: 16 })}<span>${o.h1}</span></a></li>`)}<li><a href="${ctx.link('formats')}">${icon('table', { size: 16 })}<span>Compare all formats</span></a></li></ul></section>
  </article>
  <aside class="article__aside">
    ${tocNav(toc)}
    ${f.tools.length ? html`<div><h2>Tools for ${f.name}</h2><div class="stack">${f.tools.slice(0, 4).map(s => toolCard(ctx, s, { compact: true }))}</div></div>` : ''}
  </aside>
</div>`,
        jsonLd: [{
          '@type': 'TechArticle',
          headline: f.h1,
          description: f.description,
          datePublished: f.updated || undefined,
          dateModified: f.updated || undefined,
          inLanguage: 'en',
          mainEntityOfPage: ctx.absolute(ctx.path),
          proficiencyLevel: 'Beginner',
          about: { '@type': 'Thing', name: `${f.name} subtitle format` },
          ...ORG(ctx)
        }]
      };
    }
  }));

  return [hub, ...refs];
}
