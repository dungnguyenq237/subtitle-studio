import type { Raw } from './html';
import type { PageLocale } from '../i18n/locales';
import type { SiteConfig } from '../site/config';

export type PageKind =
  | 'home' | 'tool' | 'editor' | 'hub' | 'guide' | 'format' | 'reference' | 'info' | 'legal';

export type Vars = Record<string, string | number>;
export type Translate = (key: string, vars?: Vars) => string;

export interface Crumb { name: string; href: string }

export interface PageContext {
  locale: PageLocale;
  /** Shared catalog lookup (common + tools + core namespaces) with English fallback. */
  t: Translate;
  /** Href for another page by id, in this locale when that page exists in it, otherwise English. */
  link(pageId: string): string;
  /** True when the page with this id exists in the given locale (default: current). */
  hasPage(pageId: string, locale?: PageLocale): boolean;
  /** Absolute canonical URL for a site path. */
  absolute(path: string): string;
  site: SiteConfig;
  /** This page's id and path in this locale. */
  pageId: string;
  path: string;
}

export interface PageRender {
  title: string;
  description: string;
  /** Inner HTML of <main>. */
  body: Raw | string;
  /** Client entry names: files in src/client/entries/<name>.ts. 'app' is always included. */
  entries?: string[];
  /** Extra JSON-LD nodes (WebPage + BreadcrumbList are added automatically). */
  jsonLd?: Record<string, unknown>[];
  breadcrumbs?: Crumb[];
  /** Defaults to 'index, follow, max-image-preview:large'. */
  robots?: string;
  ogType?: 'website' | 'article';
  /** Extra client messages to embed for this page (merged over shared catalogs). */
  messages?: Record<string, string>;
  /** Extra class on <body>. */
  bodyClass?: string;
  /** 'app' renders full-width main without the content container (editor). */
  layout?: 'default' | 'app';
  /** Whether the page has enough publisher content to ever be ad-eligible (still gated by config). */
  adEligible?: boolean;
  /** Article dates for guides (ISO yyyy-mm-dd). */
  published?: string;
  updated?: string;
}

export interface PageDef {
  /** Stable unique id, e.g. 'home', 'tool:srt-to-vtt', 'guide:fix-subtitle-drift', 'about'. */
  id: string;
  /** English path with leading and trailing slash, e.g. '/srt-to-vtt/'. */
  path: string;
  kind: PageKind;
  /** Locales in which this page is generated. Only fully translated locales belong here. */
  locales: PageLocale[];
  /** Source files whose git history determines sitemap lastmod. */
  sources?: string[];
  /** Explicit lastmod (ISO date) — overrides sources. */
  lastmod?: string;
  /** Exclude from sitemap (e.g. utility pages). */
  sitemap?: boolean;
  render(ctx: PageContext): PageRender;
}

/** Page modules in src/pages/** export `pages`. */
export type PageModule = { pages: PageDef[] | (() => PageDef[] | Promise<PageDef[]>) };
