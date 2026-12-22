/** Shared helpers for checks that read the built site (dist/ or the DIST env directory). */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import { headInfo, type HeadInfo } from './html';

export const ROOT = process.cwd();

/** Built site directory: DIST env (relative to cwd) or dist/. Exits with a clear message when missing. */
export function distDir(): string {
  const dir = resolve(ROOT, process.env.DIST || 'dist');
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    console.error(`Build output not found at ${dir}. Run \`npm run build\` first (or set DIST=<dir>).`);
    process.exit(2);
  }
  return dir;
}

/** Recursive file list (absolute paths), sorted. */
export function walkFiles(dir: string, filter: (file: string) => boolean = () => true): string[] {
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[])
    .map(f => join(dir, f))
    .filter(f => statSync(f).isFile() && filter(f))
    .sort();
}

/** POSIX path relative to dist, e.g. 'guides/index.html'. */
export function relPosix(dist: string, file: string): string {
  return relative(dist, file).split(sep).join('/');
}

/** URL path that serves a file: 'guides/index.html' → '/guides/', 'about.html' → '/about.html'. */
export function urlPathOf(rel: string): string {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

export interface Resolved { file: string; rel: string; viaDirectory: boolean }

/**
 * Map a URL path ('/guides/', '/a.css', '/guides') to a dist file. Directory paths serve index.html.
 * `viaDirectory` is true when a path without trailing slash only resolves as a directory (host redirects).
 */
export function resolveUrlPath(dist: string, urlPath: string): Resolved | null {
  let decoded: string;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  const clean = posix.normalize('/' + decoded.replace(/^\/+/, ''));
  if (clean.split('/').includes('..')) return null;
  const parts = clean.split('/').filter(Boolean);
  const target = join(dist, ...parts);
  if (!target.startsWith(dist)) return null;
  const isFile = (p: string) => existsSync(p) && statSync(p).isFile();
  if (clean.endsWith('/')) {
    const index = join(target, 'index.html');
    return isFile(index) ? { file: index, rel: relPosix(dist, index), viaDirectory: false } : null;
  }
  if (isFile(target)) return { file: target, rel: relPosix(dist, target), viaDirectory: false };
  const index = join(target, 'index.html');
  if (isFile(index)) return { file: index, rel: relPosix(dist, index), viaDirectory: true };
  return null;
}

export interface HtmlPage {
  file: string;
  rel: string;
  urlPath: string;
  html: string;
  head: HeadInfo;
  /** Legacy redirect stub (meta refresh). */
  isRedirect: boolean;
  is404: boolean;
  robots: string;
  noindex: boolean;
}

export function loadHtmlPages(dist: string): HtmlPage[] {
  return walkFiles(dist, f => f.endsWith('.html')).map(file => {
    const rel = relPosix(dist, file);
    const html = readFileSync(file, 'utf8');
    const head = headInfo(html);
    const robots = (head.metaName.get('robots') ?? []).join(',').toLowerCase();
    return {
      file, rel, urlPath: urlPathOf(rel), html, head, robots,
      isRedirect: head.isRedirectStub,
      is404: rel === '404.html' || rel === '404/index.html',
      noindex: /\bnoindex\b|\bnone\b/.test(robots)
    };
  });
}

export function readText(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}
