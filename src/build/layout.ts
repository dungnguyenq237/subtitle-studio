/** Document shell: <head> metadata, header, footer. */
import { html, raw, jsonScript, type Raw } from './html';
import { icon } from './icons';
import type { PageContext, PageDef, PageRender } from './types';
import { LANGUAGES, OG_LOCALE, dirOf, type PageLocale } from '../i18n/locales';
import { TOOLS, TOOL_CATEGORIES } from '../site/routes';
import { renderAdSlot } from '../advertising/slots';
import { ADSENSE_PUBLISHER_ID } from './adsense';

export interface AssetInfo {
  /** Global stylesheet(s). */
  css: string[];
  /** Per-entry JS file and CSS bundle. */
  entries: Record<string, { js: string; css: string[] }>;
  /** Font files to preload on every page. */
  preload: string[];
  /** Extra font files to preload per page locale (e.g. the Vietnamese subset on /vi/). */
  preloadByLocale?: Record<string, string[]>;
  /** Worker script URLs by name (src/workers/<name>.worker.ts). */
  workers: Record<string, string>;
}

/** Runs before first paint: theme preference + js flag. Exported so CSP hashes can be computed. */
export const INLINE_HEAD_SCRIPT = "(()=>{const d=document.documentElement;d.classList.add('js');let t='system';try{const s=localStorage.getItem('site-theme');if(s==='light'||s==='dark')t=s}catch(e){}d.dataset.themePreference=t;const r=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;d.dataset.theme=r;d.style.colorScheme=r})()";

export interface LayoutInput {
  def: PageDef;
  page: PageRender;
  ctx: PageContext;
  assets: AssetInfo;
  /** locale -> path for every locale this page exists in */
  alternates: Partial<Record<PageLocale, string>>;
  /** Client messages for this page (already merged with fallback). */
  messages: Record<string, string>;
}

const BRAND_MARK = raw('<svg class="brand__mark" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><rect width="28" height="28" rx="7" fill="var(--accent)"/><path d="M7 10.5h14M7 14.5h8.5M7 18.5h11.5" stroke="var(--on-accent)" stroke-width="2.2" stroke-linecap="round"/></svg>');

function header(ctx: PageContext): Raw {
  const { t } = ctx;
  const T = (key: string) => html`<span data-i18n="${key}">${t(key)}</span>`;
  return html`<header class="site-header">
  <div class="site-header__inner">
    <a class="brand" href="${ctx.link('home')}">${BRAND_MARK}<span class="brand__name">Subtitle Studio</span></a>
    <nav class="site-nav" id="site-nav" aria-label="${t('nav.main')}" data-i18n-attr="aria-label:nav.main">
      <details class="menu" data-menu>
        <summary class="nav-link">${T('nav.tools')}${icon('chevron-down', { size: 16, className: 'menu__chev' })}</summary>
        <div class="menu__panel">
          <div class="menu__grid">
            ${TOOL_CATEGORIES.map(cat => html`<div class="menu__group">
              <p class="menu__heading" data-i18n="cat.${cat}">${t(`cat.${cat}`)}</p>
              <ul>${TOOLS.filter(tool => tool.category === cat).map(tool => html`<li><a href="${ctx.link('tool:' + tool.slug)}">${icon(tool.icon, { size: 16 })}<span data-i18n="tool.${tool.slug}.name">${t(`tool.${tool.slug}.name`)}</span></a></li>`)}</ul>
            </div>`)}
          </div>
          <a class="menu__all" href="${ctx.link('tools')}">${T('nav.allTools')}${icon('arrow-right', { size: 16 })}</a>
        </div>
      </details>
      <a class="nav-link" href="${ctx.link('tool:subtitle-editor')}"${ctx.pageId === 'tool:subtitle-editor' ? raw(' aria-current="page"') : ''}>${T('nav.editor')}</a>
      <a class="nav-link" href="${ctx.link('guides')}"${ctx.pageId.startsWith('guide') ? raw(' aria-current="page"') : ''}>${T('nav.guides')}</a>
    </nav>
    <div class="site-header__controls">
      <div class="lang-select">
        <label class="visually-hidden" for="site-language" data-i18n="lang.choose">${t('lang.choose')}</label>
        ${icon('languages', { size: 18, className: 'lang-select__icon' })}
        <select id="site-language" class="lang-select__control">${LANGUAGES.map(l => html`<option value="${l.code}" lang="${l.code}" dir="${l.dir}"${l.code === ctx.locale ? raw(' selected') : ''}>${l.name}</option>`)}</select>
      </div>
      <div class="theme-switch" role="group" aria-label="${t('theme.label')}" data-i18n-attr="aria-label:theme.label">
        <button type="button" class="icon-btn" data-theme-choice="system" aria-pressed="true" aria-label="${t('theme.system')}" title="${t('theme.system')}" data-i18n-attr="aria-label:theme.system;title:theme.system">${icon('monitor', { size: 17 })}</button>
        <button type="button" class="icon-btn" data-theme-choice="light" aria-pressed="false" aria-label="${t('theme.light')}" title="${t('theme.light')}" data-i18n-attr="aria-label:theme.light;title:theme.light">${icon('sun', { size: 17 })}</button>
        <button type="button" class="icon-btn" data-theme-choice="dark" aria-pressed="false" aria-label="${t('theme.dark')}" title="${t('theme.dark')}" data-i18n-attr="aria-label:theme.dark;title:theme.dark">${icon('moon', { size: 17 })}</button>
      </div>
      <button type="button" class="icon-btn nav-toggle" aria-controls="site-nav" aria-expanded="false" aria-label="${t('nav.menu')}" data-nav-toggle data-i18n-attr="aria-label:nav.menu">${icon('menu', { size: 20 })}</button>
    </div>
  </div>
</header>
<div class="lang-notice" data-lang-notice role="status" hidden></div>`;
}

function footer(ctx: PageContext): Raw {
  const { t } = ctx;
  const link = (id: string, key: string) => html`<li><a href="${ctx.link(id)}" data-i18n="${key}">${t(key)}</a></li>`;
  return html`<footer class="site-footer">
  <div class="site-footer__inner">
    <div class="site-footer__brand">
      <a class="brand" href="${ctx.link('home')}">${BRAND_MARK}<span class="brand__name">Subtitle Studio</span></a>
      <p data-i18n="footer.tagline">${t('footer.tagline')}</p>
      <p class="site-footer__note" data-i18n="footer.note">${t('footer.note')}</p>
    </div>
    <nav class="site-footer__col" aria-labelledby="f-tools"><p class="site-footer__heading" id="f-tools" data-i18n="footer.tools">${t('footer.tools')}</p><ul>
      ${TOOLS.filter(tool => tool.popular).slice(0, 7).map(tool => html`<li><a href="${ctx.link('tool:' + tool.slug)}" data-i18n="tool.${tool.slug}.name">${t(`tool.${tool.slug}.name`)}</a></li>`)}
      ${link('tools', 'footer.allTools')}
    </ul></nav>
    <nav class="site-footer__col" aria-labelledby="f-learn"><p class="site-footer__heading" id="f-learn" data-i18n="footer.learn">${t('footer.learn')}</p><ul>
      ${link('guides', 'footer.guides')}${link('formats', 'footer.formats')}${link('glossary', 'footer.glossary')}${link('examples', 'footer.examples')}
    </ul></nav>
    <nav class="site-footer__col" aria-labelledby="f-project"><p class="site-footer__heading" id="f-project" data-i18n="footer.project">${t('footer.project')}</p><ul>
      ${link('about', 'footer.about')}${link('contact', 'footer.contact')}${link('privacy', 'footer.privacy')}${link('terms', 'footer.terms')}${link('accessibility', 'footer.accessibility')}${link('advertising', 'footer.advertising')}${link('changelog', 'footer.changelog')}
      <li><a href="${ctx.site.repo}" rel="noopener" data-i18n="footer.github">${t('footer.github')}</a></li>
    </ul></nav>
  </div>
  <div class="site-footer__bottom"><p>© ${new Date().getUTCFullYear()} Subtitle Studio</p></div>
</footer>`;
}

export function renderDocument(input: LayoutInput): string {
  const { def, page, ctx, assets, alternates, messages } = input;
  const locale = ctx.locale;
  const canonical = ctx.absolute(ctx.path);
  const entries = ['app', ...(page.entries ?? []).filter(e => e !== 'app')];
  const css = [...assets.css, ...entries.flatMap(e => assets.entries[e]?.css ?? [])];
  const js = entries.map(e => {
    const entry = assets.entries[e];
    if (!entry) throw new Error(`Unknown client entry "${e}" on ${def.id}. Create src/client/entries/${e}.ts`);
    return entry.js;
  });
  const altLocales = Object.keys(alternates) as PageLocale[];
  const crumbs = page.breadcrumbs ?? [];
  const graph: Record<string, unknown>[] = [
    {
      '@type': def.kind === 'guide' ? 'WebPage' : 'WebPage',
      '@id': canonical + '#webpage',
      url: canonical,
      name: page.title,
      description: page.description,
      inLanguage: locale,
      isPartOf: { '@id': ctx.absolute('/') + '#website' }
    },
    ...(crumbs.length > 1 ? [{
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: ctx.absolute(c.href) }))
    }] : []),
    ...(def.kind === 'home' ? [{
      '@type': 'WebSite', '@id': ctx.absolute('/') + '#website', url: ctx.absolute('/'), name: 'Subtitle Studio', inLanguage: locale
    }] : []),
    ...(page.jsonLd ?? [])
  ];
  const data = {
    locale,
    pageId: def.id,
    kind: def.kind,
    alternates,
    messages,
    workers: assets.workers
  };
  const robots = page.robots ?? 'index, follow, max-image-preview:large';
  const ogImage = ctx.absolute('/og/default.png');
  const adSlot = renderAdSlot({ kind: def.kind, locale, adEligible: page.adEligible ?? false, position: 'content-end' });
  const mainInner = page.layout === 'app' ? html`${raw(String(page.body))}` : html`<div class="container">${raw(String(page.body))}</div>${raw(adSlot)}`;

  return '<!doctype html>\n' + html`<html lang="${locale}" dir="${dirOf(locale)}" data-kind="${def.kind}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${robots}">
${altLocales.length > 1 ? html`${altLocales.map(l => html`<link rel="alternate" hreflang="${l}" href="${ctx.absolute(alternates[l] as string)}">\n`)}<link rel="alternate" hreflang="x-default" href="${ctx.absolute(alternates.en ?? ctx.path)}">` : ''}
<meta name="theme-color" content="${ctx.site.themeColor.light}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${ctx.site.themeColor.dark}" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<meta name="google-adsense-account" content="${ADSENSE_PUBLISHER_ID}">
<meta property="og:type" content="${page.ogType ?? 'website'}">
<meta property="og:site_name" content="Subtitle Studio">
<meta property="og:locale" content="${OG_LOCALE[locale]}">
${altLocales.filter(l => l !== locale).map(l => html`<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">\n`)}<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Subtitle Studio">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${page.title}">
<meta name="twitter:description" content="${page.description}">
<meta name="twitter:image" content="${ogImage}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
${[...assets.preload, ...(assets.preloadByLocale?.[locale] ?? [])].map(f => html`<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>\n`)}<script>${raw(INLINE_HEAD_SCRIPT)}</script>
${css.map(href => html`<link rel="stylesheet" href="${href}">\n`)}<script type="application/ld+json">${jsonScript({ '@context': 'https://schema.org', '@graph': graph })}</script>
<script type="application/json" id="page-data">${jsonScript(data)}</script>
${js.map(src => html`<script type="module" src="${src}"></script>\n`)}</head>
<body class="${page.bodyClass ?? ''}">
<a class="skip-link" href="#main" data-i18n="skip">${ctx.t('skip')}</a>
${header(ctx)}
<main id="main" class="site-main${page.layout === 'app' ? ' site-main--app' : ''}" tabindex="-1">
${mainInner}
</main>
${footer(ctx)}
</body>
</html>
`.value;
}
