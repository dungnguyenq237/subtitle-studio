/**
 * Standard tool page: breadcrumbs, H1, intro, workspace, privacy note, how-to, example, details,
 * limitations, FAQ, related tools and guides. Tool modules supply the workspace markup and client entry.
 */
import { html, raw, type Raw } from './html';
import { icon } from './icons';
import { breadcrumbs, codeBlock, faqList, inline, markdown, privacyNote, toolCard } from './components';
import { loadToolContent, type ToolContent } from './content';
import { interpolate } from './i18n';
import type { PageContext, PageDef, Vars } from './types';
import { toolBySlug } from '../site/routes';
import type { PageLocale } from '../i18n/locales';
import { guideTitle } from './guide-index';

export type UiText = (key: string, vars?: Vars) => string;

export interface ToolPageOptions {
  slug: string;
  /** Client entry names (src/client/entries/<name>.ts). */
  entries: string[];
  /** Workspace markup (inside <section class="workspace">). */
  workspace(ctx: PageContext, ui: UiText, content: ToolContent): Raw;
  /** Full-width app layout (editor). */
  layout?: 'default' | 'app';
  /** Extra source files for lastmod. */
  sources?: string[];
  /** Render the workspace without the standard hero (app layout renders its own heading). */
  customHero?: boolean;
}

export function uiText(content: ToolContent, fallback: ToolContent): UiText {
  return (key, vars) => {
    const template = content.ui?.[key] ?? fallback.ui?.[key];
    if (template === undefined) throw new Error(`Missing ui key "${key}"`);
    return interpolate(template, vars);
  };
}

export function defineToolPage(options: ToolPageOptions): PageDef {
  const { slug } = options;
  const tool = toolBySlug(slug);
  const contents = loadToolContent(slug);
  const locales = Object.keys(contents) as PageLocale[];
  return {
    id: `tool:${slug}`,
    path: `/${slug}/`,
    kind: slug === 'subtitle-editor' ? 'editor' : 'tool',
    locales,
    sources: [`src/content/tools/en/${slug}.json`, ...(options.sources ?? [])],
    render(ctx) {
      const content = contents[ctx.locale] as ToolContent;
      const en = contents.en as ToolContent;
      const ui = uiText(content, en);
      const { t } = ctx;
      const crumbs = [
        { name: t('breadcrumb.home'), href: ctx.link('home') },
        { name: t('breadcrumb.tools'), href: ctx.link('tools') },
        { name: t(`tool.${slug}.name`), href: ctx.path }
      ];
      const messages: Record<string, string> = {};
      for (const [key, value] of Object.entries({ ...en.ui, ...content.ui })) messages[`ui.${key}`] = value;

      const hero = html`<header class="tool-hero">
  <div class="tool-hero__text">
    <p class="eyebrow"><span class="eyebrow__icon">${icon(tool.icon, { size: 16 })}</span><span data-i18n="cat.${tool.category}">${t(`cat.${tool.category}`)}</span></p>
    <h1>${content.h1}</h1>
    <p class="lead">${inline(content.intro)}</p>
  </div>
  <div class="tool-hero__actions">
    <button type="button" class="icon-btn" data-favorite="${slug}" aria-pressed="false" aria-label="${t('action.favorite')}" title="${t('action.favorite')}">${icon('star', { size: 18 })}</button>
    <button type="button" class="icon-btn" data-share aria-label="${t('action.share')}" title="${t('action.share')}">${icon('share-2', { size: 18 })}</button>
  </div>
</header>`;

      const body = html`
${breadcrumbs(ctx, crumbs)}
${options.customHero ? '' : hero}
<section class="workspace" aria-label="${t('tool.workspace')}" data-tool="${slug}">
${options.workspace(ctx, ui, content)}
</section>
${privacyNote(ctx)}
<div class="tool-content">
  <section class="tool-section" aria-labelledby="howto">
    <h2 id="howto"><span data-i18n="tool.howTo">${t('tool.howTo')}</span></h2>
    <ol class="steps">${content.steps.map(s => html`<li><h3>${s.title}</h3><p>${inline(s.body)}</p></li>`)}</ol>
  </section>
  ${content.example ? html`<section class="tool-section" aria-labelledby="example">
    <h2 id="example"><span data-i18n="tool.example">${t('tool.example')}</span></h2>
    ${content.example.intro ? html`<p>${inline(content.example.intro)}</p>` : ''}
    <div class="before-after">
      ${codeBlock(content.example.input, content.example.inputLabel ?? t('tool.input'))}
      ${codeBlock(content.example.output, content.example.outputLabel ?? t('tool.output'))}
    </div>
  </section>` : ''}
  ${content.sections.map((s, i) => html`<section class="tool-section prose" aria-labelledby="s${i}"><h2 id="s${i}">${s.heading}</h2>${markdown(s.body)}</section>`)}
  ${content.limitations.length ? html`<section class="tool-section" aria-labelledby="limits">
    <h2 id="limits"><span data-i18n="tool.limitations">${t('tool.limitations')}</span></h2>
    <ul class="bullets">${content.limitations.map(l => html`<li>${inline(l)}</li>`)}</ul>
  </section>` : ''}
  ${content.faq.length ? html`<section class="tool-section" aria-labelledby="faq">
    <h2 id="faq"><span data-i18n="tool.faq">${t('tool.faq')}</span></h2>
    ${faqList(content.faq)}
  </section>` : ''}
  <section class="tool-section" aria-labelledby="related">
    <h2 id="related"><span data-i18n="tool.related">${t('tool.related')}</span></h2>
    <div class="card-grid">${tool.related.map(r => toolCard(ctx, r))}</div>
  </section>
  ${tool.guides.length ? html`<section class="tool-section" aria-labelledby="guides">
    <h2 id="guides"><span data-i18n="tool.guides">${t('tool.guides')}</span></h2>
    <ul class="link-list">${tool.guides.map(g => html`<li><a href="${ctx.link('guide:' + g)}"${ctx.locale !== 'en' ? raw(' hreflang="en"') : ''}>${icon('book-open', { size: 16 })}<span>${guideTitle(g)}</span></a>${ctx.locale !== 'en' ? html` <span class="badge">${t('tool.englishContent')}</span>` : ''}</li>`)}</ul>
  </section>` : ''}
</div>`;

      const faqLd = content.faq.length ? [{
        '@type': 'FAQPage',
        mainEntity: content.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '') } }))
      }] : [];

      return {
        title: content.meta.title,
        description: content.meta.description,
        body,
        entries: options.entries,
        breadcrumbs: crumbs,
        messages,
        layout: options.layout,
        adEligible: true,
        jsonLd: [{
          '@type': 'WebApplication',
          name: content.h1,
          url: ctx.absolute(ctx.path),
          description: content.meta.description,
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript and a modern web browser',
          isAccessibleForFree: true,
          inLanguage: ctx.locale,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }, ...faqLd]
      };
    }
  };
}

export { raw };
