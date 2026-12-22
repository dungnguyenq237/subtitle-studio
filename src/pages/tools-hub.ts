/**
 * /tools/ hub: every tool grouped by category, a client-side filter (progressive enhancement: without
 * JavaScript every tool stays visible) and a symptom-based "which tool do I need?" helper.
 * Content: src/content/home/<locale>.json → "toolsHub" (+ "ui.hub*" client strings).
 */
import { html, type Raw } from '../build/html';
import { icon } from '../build/icons';
import { breadcrumbs, toolCard } from '../build/components';
import { interpolate } from '../build/i18n';
import type { PageContext, PageDef } from '../build/types';
import { TOOLS, TOOL_CATEGORIES } from '../site/routes';
import type { PageLocale } from '../i18n/locales';
import { homeContent, homeMessages, type HomeContent } from './home';

/** Symptom → tool. Text: toolsHub.helper.items.<id>. */
const HELPER: [id: string, slug: string][] = [
  ['offset', 'subtitle-sync'],
  ['drift', 'subtitle-drift-fixer'],
  ['fps', 'subtitle-frame-rate-converter'],
  ['garbled', 'subtitle-encoding-fixer'],
  ['rejected', 'subtitle-repair'],
  ['format', 'subtitle-converter'],
  ['transcript', 'remove-timestamps'],
  ['fast', 'subtitle-quality-checker'],
  ['bilingual', 'bilingual-subtitles'],
  ['batch', 'batch-subtitle-converter']
];

function helper(ctx: PageContext, c: HomeContent): Raw {
  const h = c.toolsHub.helper;
  return html`<section class="hub-helper panel" aria-labelledby="hub-helper">
  <h2 id="hub-helper" class="hub-helper__title">${icon('signpost', { size: 20 })}<span>${h.heading}</span></h2>
  <p class="hub-helper__intro">${h.intro}</p>
  <ul class="hub-helper__list">${HELPER.map(([id, slug]) => html`<li class="hub-helper__item">
    <span class="hub-helper__symptom">${h.items[id]}</span>
    <a class="hub-helper__tool" href="${ctx.link('tool:' + slug)}">${ctx.t(`tool.${slug}.name`)}${icon('arrow-right', { size: 16, className: 'hub-helper__arrow' })}</a>
  </li>`)}</ul>
</section>`;
}

const contents = homeContent();

export const pages: PageDef[] = [{
  id: 'tools',
  path: '/tools/',
  kind: 'hub',
  locales: Object.keys(contents) as PageLocale[],
  sources: ['src/content/home/en.json', 'src/pages/tools-hub.ts', 'src/site/routes.ts'],
  render(ctx) {
    const c = contents[ctx.locale] as HomeContent;
    const en = contents.en as HomeContent;
    const hub = c.toolsHub;
    const { t } = ctx;
    const crumbs = [
      { name: t('breadcrumb.home'), href: ctx.link('home') },
      { name: t('breadcrumb.tools'), href: ctx.path }
    ];
    const body = html`
${breadcrumbs(ctx, crumbs)}
<header class="hub-hero">
  <h1>${hub.h1}</h1>
  <p class="lead">${hub.intro}</p>
  <p class="hub-hero__count">${interpolate(hub.count, { count: TOOLS.length, categories: TOOL_CATEGORIES.length })}</p>
</header>
<div class="hub-search js-only" role="search">
  <label class="field__label" for="hub-search">${hub.searchLabel}</label>
  <div class="hub-search__box">
    ${icon('search', { size: 18, className: 'hub-search__icon' })}
    <input type="search" class="input hub-search__input" id="hub-search" placeholder="${hub.searchPlaceholder}" autocomplete="off" spellcheck="false" aria-controls="hub-groups" aria-describedby="hub-search-status">
  </div>
  <p class="status hub-search__status" id="hub-search-status" role="status" aria-live="polite"></p>
</div>
<nav class="hub-jump" aria-label="${hub.jumpLabel}"><ul class="cluster">${TOOL_CATEGORIES.map(cat => html`<li><a class="chip" href="#cat-${cat}" data-jump="${cat}">${t(`cat.${cat}`)}</a></li>`)}</ul></nav>
${helper(ctx, c)}
<div class="hub-groups" id="hub-groups">
${TOOL_CATEGORIES.map(cat => html`<section class="hub-group" aria-labelledby="cat-${cat}" data-hub-group="${cat}">
  <div class="hub-group__head"><h2 id="cat-${cat}">${t(`cat.${cat}`)}</h2><p>${t(`cat.${cat}.summary`)}</p></div>
  <ul class="card-grid hub-group__list">${TOOLS.filter(tool => tool.category === cat).map(tool => html`<li data-hub-item>${toolCard(ctx, tool.slug)}</li>`)}</ul>
</section>`)}
</div>`;
    return {
      title: hub.meta.title,
      description: hub.meta.description,
      body,
      entries: ['home'],
      breadcrumbs: crumbs,
      messages: homeMessages(c, en, ctx),
      bodyClass: 'page-tools-hub',
      jsonLd: [{
        '@type': 'ItemList',
        name: hub.h1,
        numberOfItems: TOOLS.length,
        itemListElement: TOOL_CATEGORIES.flatMap(cat => TOOLS.filter(tool => tool.category === cat)).map((tool, i) => ({
          '@type': 'ListItem', position: i + 1, name: t(`tool.${tool.slug}.name`), url: ctx.absolute(ctx.link('tool:' + tool.slug))
        }))
      }]
    };
  }
}];
