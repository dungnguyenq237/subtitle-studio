/**
 * Homepage (/). Content: src/content/home/<locale>.json — a locale page is generated only when that file
 * exists and is complete relative to English (same rule as tool content). The /tools/ hub shares the file
 * (key "toolsHub") and the helpers exported here.
 */
import { html, raw, type Raw } from '../build/html';
import { icon } from '../build/icons';
import { dropzone, faqList, privacyNote, toolCard } from '../build/components';
import { loadLocalizedJson } from '../build/content';
import { formatBytes, interpolate } from '../build/i18n';
import { guideTitle } from '../build/guide-index';
import type { PageContext, PageDef } from '../build/types';
import { GUIDES, TOOLS, TOOL_CATEGORIES } from '../site/routes';
import type { PageLocale } from '../i18n/locales';
import { DEMO_OFFSET, demoCues, toSrt } from '../client/tools/home/demo-data';

/* ---------- content ---------- */

type Item = { title: string; body: string; link?: string };
export interface HomeContent {
  meta: { title: string; description: string };
  hero: { eyebrow: string; h1: string; lead: string; formatsLabel: string; dropTitle: string; workspaceLabel: string; noscript: string };
  retention: { label: string };
  popular: { heading: string; intro: string; all: string };
  categories: { heading: string; intro: string };
  demo: Record<string, string> & { cues: string[] };
  why: { heading: string; intro: string; items: Record<string, Item> };
  guides: { heading: string; intro: string; all: string };
  faq: { heading: string; items: { q: string; a: string }[] };
  toolsHub: {
    meta: { title: string; description: string };
    h1: string; intro: string; count: string; searchLabel: string; searchPlaceholder: string; jumpLabel: string;
    helper: { heading: string; intro: string; items: Record<string, string> };
  };
  /** Client strings, embedded as page messages "home.<key>". */
  ui: Record<string, string>;
}

/** Every string leaf / array length in English must exist (non-empty) in the translation. */
function contentGaps(en: unknown, other: unknown, path = ''): string[] {
  if (typeof en === 'string') return typeof other === 'string' && other.trim() ? [] : [path];
  if (Array.isArray(en)) {
    if (!Array.isArray(other) || other.length < en.length) return [path];
    return en.flatMap((v, i) => contentGaps(v, other[i], `${path}[${i}]`));
  }
  if (en && typeof en === 'object') {
    if (!other || typeof other !== 'object') return [path];
    return Object.entries(en).flatMap(([k, v]) => contentGaps(v, (other as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  }
  return [];
}

let cache: Partial<Record<PageLocale, HomeContent>> | undefined;
/** Complete home content per locale (incomplete translations are skipped with a warning). */
export function homeContent(): Partial<Record<PageLocale, HomeContent>> {
  if (cache) return cache;
  const all = loadLocalizedJson<HomeContent>('home');
  const en = all.en;
  if (!en) throw new Error('Missing English content: src/content/home/en.json');
  cache = { en };
  for (const [locale, content] of Object.entries(all) as [PageLocale, HomeContent][]) {
    if (locale === 'en') continue;
    const gaps = contentGaps(en, content);
    if (gaps.length) {
      console.warn(`[content] home/${locale}.json incomplete (${gaps.slice(0, 5).join(', ')}${gaps.length > 5 ? '…' : ''}); home and tools hub not generated in ${locale}.`);
      continue;
    }
    cache[locale] = content;
  }
  return cache;
}

/** Client messages: home.<ui key> plus tool names (so runtime interface languages translate them too). */
export function homeMessages(content: HomeContent, en: HomeContent, ctx: PageContext): Record<string, string> {
  const messages: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...en.ui, ...content.ui })) messages[`home.${key}`] = value;
  for (const tool of TOOLS) messages[`tool.${tool.slug}.name`] = ctx.t(`tool.${tool.slug}.name`);
  return messages;
}

/** Authored markdown may link with [label](tool:slug) or [label](page:id); resolved per locale. */
export function resolveLinks(ctx: PageContext, md: string): string {
  return md.replace(/\]\((tool|page):([a-z0-9:-]+)\)/g, (_m, kind: string, id: string) => `](${ctx.link(kind === 'tool' ? `tool:${id}` : id)})`);
}
const plain = (md: string) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '');

/* ---------- sections ---------- */

const FORMAT_CHIPS = ['SRT', 'WebVTT', 'ASS / SSA', 'SBV', 'TTML / DFXP', 'TXT'];
const WHY_ICONS: [string, string][] = [
  ['browser', 'laptop'], ['local', 'hard-drive'], ['account', 'user-round-x'], ['formats', 'layers'],
  ['accessible', 'accessibility'], ['free', 'gift'], ['open', 'github']
];
const PREFERRED_GUIDES = [
  'fix-subtitles-too-early-or-late', 'fix-subtitle-drift', 'convert-srt-to-webvtt',
  'repair-corrupted-subtitle-files', 'subtitle-reading-speed', 'srt-vs-webvtt-vs-ass'
];

function sectionHead(id: string, heading: string, intro?: string, aside?: Raw): Raw {
  return html`<div class="section__head home-section__head"><div><h2 id="${id}">${heading}</h2>${intro ? html`<p>${intro}</p>` : ''}</div>${aside ?? ''}</div>`;
}

function hero(ctx: PageContext, c: HomeContent): Raw {
  return html`<section class="home-hero" aria-labelledby="home-title">
  <div class="home-hero__text">
    <p class="home-hero__eyebrow">${c.hero.eyebrow}</p>
    <h1 id="home-title" class="home-hero__title">${c.hero.h1}</h1>
    <p class="home-hero__lead">${c.hero.lead}</p>
    <div class="home-formats">
      <p class="home-formats__label" id="home-formats-label">${c.hero.formatsLabel}</p>
      <ul class="home-formats__list" aria-labelledby="home-formats-label">${FORMAT_CHIPS.map(f => html`<li>${f}</li>`)}</ul>
    </div>
    ${privacyNote(ctx)}
  </div>
  <div class="home-hero__work" role="region" aria-label="${c.hero.workspaceLabel}">
    ${dropzone(ctx, { id: 'home-drop', title: c.hero.dropTitle, label: c.hero.workspaceLabel })}
    <noscript><p class="notice notice--info home-noscript">${c.hero.noscript}</p></noscript>
    <p class="status" id="home-status" role="status" aria-live="polite" data-status></p>
  </div>
</section>
<section class="home-results panel" id="home-results" aria-labelledby="home-results-title" hidden>
  <div class="home-results__head">
    <h2 class="home-results__title" id="home-results-title">${c.ui.summaryTitle}</h2>
    <p class="home-results__file" data-results-file data-user-content></p>
  </div>
  <div class="stat-grid home-results__stats" data-results-stats></div>
  <p class="home-results__reason" data-results-reason></p>
  <h3 class="home-results__subtitle">${c.ui.actionsTitle}</h3>
  <ul class="home-actions" data-results-primary></ul>
  <div class="home-actions__more" data-results-more-wrap hidden>
    <p class="home-actions__more-label">${c.ui.moreActions}</p>
    <ul class="home-actions__chips" data-results-more></ul>
  </div>
  <p class="home-results__hint">${icon('lock', { size: 15 })}<span>${c.ui.actionsHint}</span></p>
</section>`;
}

function retention(ctx: PageContext, c: HomeContent): Raw {
  return html`<section class="home-strip" data-home-strip aria-label="${c.retention.label}" hidden>
  <div class="home-strip__group" data-strip="favorites" hidden><h2 class="home-strip__heading">${icon('star', { size: 16 })}<span>${ctx.t('favorites.title')}</span></h2><ul class="home-strip__list"></ul></div>
  <div class="home-strip__group" data-strip="recent" hidden><h2 class="home-strip__heading">${icon('history', { size: 16 })}<span>${ctx.t('recent.title')}</span></h2><ul class="home-strip__list"></ul></div>
</section>`;
}

function popular(ctx: PageContext, c: HomeContent): Raw {
  return html`<section class="home-section" aria-labelledby="popular">
  ${sectionHead('popular', c.popular.heading, c.popular.intro, html`<a class="home-more" href="${ctx.link('tools')}">${c.popular.all}${icon('arrow-right', { size: 16, className: 'home-more__icon' })}</a>`)}
  <div class="card-grid">${TOOLS.filter(t => t.popular).map(t => toolCard(ctx, t.slug))}</div>
</section>`;
}

function categories(ctx: PageContext, c: HomeContent): Raw {
  return html`<section class="home-section" aria-labelledby="categories">
  ${sectionHead('categories', c.categories.heading, c.categories.intro)}
  <div class="home-cats">${TOOL_CATEGORIES.map(cat => {
    const tools = TOOLS.filter(t => t.category === cat);
    return html`<section class="home-cat" aria-labelledby="cat-${cat}">
      <div class="home-cat__head"><h3 id="cat-${cat}">${ctx.t(`cat.${cat}`)}</h3><p class="home-cat__summary">${ctx.t(`cat.${cat}.summary`)}</p></div>
      <ul class="home-cat__list">${tools.map(t => html`<li>${toolCard(ctx, t.slug, { compact: true })}</li>`)}</ul>
    </section>`;
  })}</div>
</section>`;
}

function demo(ctx: PageContext, c: HomeContent): Raw {
  const d = c.demo;
  const formats: [string, string][] = [['srt', 'SRT'], ['vtt', 'WebVTT'], ['ass', 'ASS']];
  const step = (ms: number) => String(Math.abs(ms) / 1000);
  return html`<section class="home-section" aria-labelledby="demo">
  ${sectionHead('demo', d.heading, d.intro)}
  <div class="demo panel" data-demo>
    <div class="demo__controls js-only">
      <fieldset class="demo__group">
        <legend class="demo__legend">${d.timingTitle}</legend>
        <div class="demo-timeline" aria-hidden="true">
          <span class="demo-timeline__label">${d.trackDialogue}</span><div class="demo-timeline__track" data-track="speech"></div>
          <span class="demo-timeline__label">${d.trackSubtitles}</span><div class="demo-timeline__track" data-track="cues"></div>
        </div>
        <div class="demo__offset">
          <label class="field__label" for="demo-offset">${d.offsetLabel} <output class="demo__offset-value" for="demo-offset" data-offset-value>0 s</output></label>
          <input type="range" class="demo__range" id="demo-offset" min="${DEMO_OFFSET.min}" max="${DEMO_OFFSET.max}" step="${DEMO_OFFSET.step}" value="0" aria-describedby="demo-offset-hint">
          <p class="field__hint" id="demo-offset-hint">${d.offsetHint}</p>
          <div class="cluster demo__nudges">
            ${[-500, -100].map(ms => html`<button type="button" class="btn btn--sm" data-nudge="${ms}" aria-label="${interpolate(d.earlier, { value: step(ms) })}">−${step(ms)} s</button>`)}
            ${[100, 500].map(ms => html`<button type="button" class="btn btn--sm" data-nudge="${ms}" aria-label="${interpolate(d.later, { value: step(ms) })}">+${step(ms)} s</button>`)}
            <button type="button" class="btn btn--sm btn--ghost" data-nudge="reset">${icon('rotate-ccw', { size: 15 })}<span>${d.reset}</span></button>
          </div>
        </div>
        <p class="status" data-demo-sync role="status" aria-live="polite"></p>
      </fieldset>
      <fieldset class="demo__group">
        <legend class="demo__legend">${d.formatTitle}</legend>
        <div class="segmented" role="radiogroup" aria-label="${d.formatLabel}">${formats.map(([value, label], i) => html`<input type="radio" name="demo-format" id="demo-format-${value}" value="${value}"${i === 0 ? raw(' checked') : ''}><label for="demo-format-${value}">${label}</label>`)}</div>
      </fieldset>
      <fieldset class="demo__group">
        <legend class="demo__legend">${d.qualityTitle}</legend>
        <ul class="demo__issues" data-demo-issues aria-live="polite"></ul>
        <div class="check">
          <input type="checkbox" id="demo-fix" aria-describedby="demo-fix-hint">
          <label for="demo-fix">${d.fixLabel}</label>
          <p class="field__hint" id="demo-fix-hint">${d.fixHint}</p>
        </div>
      </fieldset>
    </div>
    <figure class="demo__output">
      <figcaption class="demo__output-label"><span class="js-only">${d.outputLabel}</span><span class="no-js">${d.staticCaption}</span></figcaption>
      <pre class="output__code demo__code" tabindex="0" data-demo-output aria-label="${d.outputLabel}">${toSrt(demoCues(d.cues))}</pre>
    </figure>
  </div>
</section>`;
}

function why(ctx: PageContext, c: HomeContent): Raw {
  return html`<section class="home-section" aria-labelledby="why">
  ${sectionHead('why', c.why.heading, c.why.intro)}
  <ul class="home-why">${WHY_ICONS.map(([key, name]) => {
    const item = c.why.items[key];
    return html`<li class="home-why__item"><span class="home-why__icon">${icon(name)}</span><div><h3>${item.title}</h3><p>${item.body}</p>${item.link ? html`<a href="${ctx.site.repo}" rel="noopener">${item.link}</a>` : ''}</div></li>`;
  })}</ul>
</section>`;
}

function guides(ctx: PageContext, c: HomeContent): Raw {
  const available = (slug: string) => ctx.hasPage('guide:' + slug, 'en');
  const picks = [...PREFERRED_GUIDES, ...GUIDES.map(g => g.slug)].filter((s, i, a) => a.indexOf(s) === i && available(s)).slice(0, 6);
  if (!picks.length) return html``;
  const english = ctx.locale !== 'en';
  return html`<section class="home-section" aria-labelledby="guides">
  ${sectionHead('guides', c.guides.heading, c.guides.intro, ctx.hasPage('guides', 'en') ? html`<a class="home-more" href="${ctx.link('guides')}">${c.guides.all}${icon('arrow-right', { size: 16, className: 'home-more__icon' })}</a>` : undefined)}
  <ul class="home-guides">${picks.map(slug => html`<li><a class="home-guide" href="${ctx.link('guide:' + slug)}"${english ? raw(' hreflang="en"') : ''}>
    <span class="home-guide__icon">${icon('book-open', { size: 18 })}</span>
    <span class="home-guide__title"${english ? raw(' lang="en"') : ''}>${guideTitle(slug)}</span>
    ${english ? html`<span class="badge">${ctx.t('tool.englishContent')}</span>` : ''}
  </a></li>`)}</ul>
</section>`;
}

function faq(ctx: PageContext, c: HomeContent, items: { q: string; a: string }[]): Raw {
  return html`<section class="home-section home-faq" aria-labelledby="faq">
  <h2 id="faq">${c.faq.heading}</h2>
  ${faqList(items.map(i => ({ q: i.q, a: resolveLinks(ctx, i.a) })))}
</section>`;
}

/* ---------- page ---------- */

const contents = homeContent();

export const pages: PageDef[] = [{
  id: 'home',
  path: '/',
  kind: 'home',
  locales: Object.keys(contents) as PageLocale[],
  sources: ['src/content/home/en.json', 'src/pages/home.ts'],
  render(ctx) {
    const c = contents[ctx.locale] as HomeContent;
    const en = contents.en as HomeContent;
    const vars = { maxFile: formatBytes(ctx.site.maxFileBytes), maxBatch: formatBytes(ctx.site.maxBatchBytes) };
    const faqItems = c.faq.items.map(i => ({ q: i.q, a: interpolate(i.a, vars) }));
    const body = html`
${hero(ctx, c)}
${retention(ctx, c)}
${popular(ctx, c)}
${categories(ctx, c)}
${demo(ctx, c)}
${why(ctx, c)}
${guides(ctx, c)}
${faq(ctx, c, faqItems)}`;
    const messages = homeMessages(c, en, ctx);
    c.demo.cues.forEach((text, i) => { messages[`home.demoCue${i}`] = text; });
    return {
      title: c.meta.title,
      description: c.meta.description,
      body,
      entries: ['home'],
      messages,
      bodyClass: 'page-home',
      adEligible: true,
      jsonLd: [{
        '@type': 'WebApplication',
        '@id': ctx.absolute('/') + '#app',
        name: 'Subtitle Studio',
        url: ctx.absolute(ctx.path),
        description: c.meta.description,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript and a modern web browser',
        isAccessibleForFree: true,
        inLanguage: ctx.locale,
        featureList: TOOLS.map(t => ctx.t(`tool.${t.slug}.name`)),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      }, {
        '@type': 'FAQPage',
        mainEntity: faqItems.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } }))
      }]
    };
  }
}];
