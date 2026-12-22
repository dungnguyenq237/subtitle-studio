/** Inline Lucide icons (ISC licence, lucide-static). Build-time only. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { raw, type Raw } from './html';

const require = createRequire(import.meta.url);
const iconDir = join(dirname(require.resolve('lucide-static/package.json')), 'icons');
const cache = new Map<string, string>();

/** Additional brand icons not in Lucide (drawn for this project). */
const CUSTOM: Record<string, string> = {
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>'
};

function inner(name: string): string {
  const hit = cache.get(name);
  if (hit) return hit;
  let body = CUSTOM[name];
  if (!body) {
    const svg = readFileSync(join(iconDir, `${name}.svg`), 'utf8');
    body = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
      .replace(/\s*\n\s*/g, '').trim();
  }
  cache.set(name, body);
  return body;
}

/** Decorative icon (aria-hidden). Pass a label for a meaningful standalone icon. */
export function icon(name: string, options: { size?: number; label?: string; className?: string } = {}): Raw {
  const size = options.size ?? 20;
  const a11y = options.label ? `role="img" aria-label="${options.label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true" focusable="false"';
  return raw(`<svg class="icon${options.className ? ' ' + options.className : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${inner(name)}</svg>`);
}
