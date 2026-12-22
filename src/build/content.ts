/** Loaders for authored content in src/content/**. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAGE_LOCALES, type PageLocale } from '../i18n/locales';

export const CONTENT_DIR = join(process.cwd(), 'src', 'content');

export interface ToolContent {
  meta: { title: string; description: string };
  h1: string;
  /** Inline markdown. */
  intro: string;
  /** Workspace labels and client messages. Exposed to client code as `ui.<key>`. */
  ui: Record<string, string>;
  steps: { title: string; body: string }[];
  example?: { intro?: string; inputLabel?: string; input: string; outputLabel?: string; output: string };
  /** Block markdown sections (what it does, format notes, browser usage…). */
  sections: { heading: string; body: string }[];
  /** Inline markdown bullet points. */
  limitations: string[];
  faq: { q: string; a: string }[];
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

/** Content for a tool in every locale where it exists and is complete relative to English. */
export function loadToolContent(slug: string): Partial<Record<PageLocale, ToolContent>> {
  const out: Partial<Record<PageLocale, ToolContent>> = {};
  const enPath = join(CONTENT_DIR, 'tools', 'en', `${slug}.json`);
  if (!existsSync(enPath)) throw new Error(`Missing English content: src/content/tools/en/${slug}.json`);
  const en = readJson<ToolContent>(enPath);
  out.en = en;
  for (const locale of PAGE_LOCALES) {
    if (locale === 'en') continue;
    const path = join(CONTENT_DIR, 'tools', locale, `${slug}.json`);
    if (!existsSync(path)) continue;
    const content = readJson<ToolContent>(path);
    const missing = toolContentGaps(en, content);
    if (missing.length) {
      console.warn(`[content] ${locale}/${slug}.json incomplete (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}); page not generated in ${locale}.`);
      continue;
    }
    out[locale] = content;
  }
  return out;
}

export function toolContentGaps(en: ToolContent, other: ToolContent): string[] {
  const gaps: string[] = [];
  if (!other.meta?.title || !other.meta?.description) gaps.push('meta');
  if (!other.h1) gaps.push('h1');
  if (!other.intro) gaps.push('intro');
  for (const key of Object.keys(en.ui ?? {})) if (typeof other.ui?.[key] !== 'string' || !other.ui[key].trim()) gaps.push(`ui.${key}`);
  if ((other.steps?.length ?? 0) < (en.steps?.length ?? 0)) gaps.push('steps');
  if ((other.faq?.length ?? 0) < (en.faq?.length ?? 0)) gaps.push('faq');
  if ((other.sections?.length ?? 0) < (en.sections?.length ?? 0)) gaps.push('sections');
  if (en.example && !other.example) gaps.push('example');
  return gaps;
}

/** Generic JSON content per locale (e.g. src/content/home/<locale>.json). */
export function loadLocalizedJson<T>(dir: string): Partial<Record<PageLocale, T>> {
  const out: Partial<Record<PageLocale, T>> = {};
  for (const locale of PAGE_LOCALES) {
    const path = join(CONTENT_DIR, dir, `${locale}.json`);
    if (existsSync(path)) out[locale] = readJson<T>(path);
  }
  return out;
}

export interface Frontmatter { [key: string]: string }

/** Minimal frontmatter parser: `key: value` lines between --- fences. Lists are comma-separated. */
export function parseFrontmatter(source: string): { data: Frontmatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  const data: Frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (m) data[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return { data, body: source.slice(match[0].length) };
}

export const list = (value: string | undefined): string[] =>
  (value ?? '').split(',').map(s => s.trim()).filter(Boolean);

export function listMarkdown(dir: string): { slug: string; data: Frontmatter; body: string; file: string }[] {
  const full = join(CONTENT_DIR, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full).filter(f => f.endsWith('.md')).sort().map(file => {
    const { data, body } = parseFrontmatter(readFileSync(join(full, file), 'utf8'));
    return { slug: file.replace(/\.md$/, ''), data, body, file: join('src', 'content', dir, file) };
  });
}
